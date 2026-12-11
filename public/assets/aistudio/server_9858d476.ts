import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { centralSmsGateway } from './server/sms/gateway.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getArgValue(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const prefixed = process.argv.find((a) => a.startsWith(`${flag}=`));
  return prefixed ? prefixed.slice(flag.length + 1) : undefined;
}

function resolveListenPort(): number {
  const cliPortRaw = getArgValue('--port');
  const cliPort = cliPortRaw ? Number(cliPortRaw) : NaN;
  if (Number.isFinite(cliPort) && cliPort > 0) {
    return cliPort;
  }
  const envPort = Number(process.env.PORT);
  if (process.env.NODE_ENV === 'production') {
    return Number.isFinite(envPort) && envPort > 0 ? envPort : 3000;
  }
  // In dev mode, Cloud Run containers often inject PORT=8080 for the outer nginx proxy;
  // Vite/Express dev server must listen on port 3000 unless explicitly overridden.
  if (Number.isFinite(envPort) && envPort > 0 && envPort !== 8080) {
    return envPort;
  }
  return 3000;
}

async function startServer() {
  const app = express();
  const PORT = resolveListenPort();
  const HOST = getArgValue('--host') || '0.0.0.0';

  app.use(express.json({ limit: '2mb' }));

  // Health Check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'demo-tiles-billing', timestamp: new Date().toISOString() });
  });

  // SMS Gateway Status (Never exposes secret API keys; reports only configured status booleans)
  app.get('/api/sms/status', (_req, res) => {
    res.json({
      defaultProvider: centralSmsGateway.getDefaultProviderId(),
      defaultSenderId: (process.env.SMS_SENDER_ID || 'DEMOTILES').trim(),
      defaultRatePerSms: Number(process.env.SMS_DEFAULT_RATE) || 0.35,
      providers: centralSmsGateway.listProvidersStatus(),
    });
  });

  // Check Live SMS Balance via Active Provider
  app.post('/api/sms/balance', async (req, res) => {
    try {
      const { providerId, customBalanceUrl, customAuthHeader } = req.body || {};
      const adapter = centralSmsGateway.getProvider(providerId);
      const result = await adapter.checkBalance({
        customBalanceUrl: customBalanceUrl ? String(customBalanceUrl) : undefined,
        customAuthHeader: customAuthHeader ? String(customAuthHeader) : undefined,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({
        success: false,
        balanceText: 'Server Error',
        note: err instanceof Error ? err.message : 'Balance check error',
        checkedAt: new Date().toISOString(),
      });
    }
  });

  // Check Delivery Report for a Sent Message ID
  app.post('/api/sms/delivery-report', async (req, res) => {
    try {
      const { providerId, providerMessageId } = req.body || {};
      if (!providerMessageId) {
        return res.status(400).json({ success: false, error: 'providerMessageId required' });
      }
      const adapter = centralSmsGateway.getProvider(providerId);
      if (!adapter.checkDeliveryReport) {
        return res.json({
          success: true,
          provider: adapter.id,
          providerMessageId,
          deliveryStatus: 'SENT',
          rawResponse: 'Provider does not expose a separate pull DLR endpoint; status reflects submission.',
        });
      }
      const report = await adapter.checkDeliveryReport(String(providerMessageId));
      return res.json(report);
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Delivery report error',
      });
    }
  });

  // Send Single SMS via Backend Central Gateway
  app.post('/api/sms/send', async (req, res) => {
    try {
      const {
        providerId,
        to,
        message,
        senderId,
        ratePerPart,
        duplicateWindowMinutes,
        referenceId,
        smsOptOut,
        customApiUrl,
        customAuthHeader,
      } = req.body || {};

      const result = await centralSmsGateway.sendSingle({
        providerId,
        to: String(to || ''),
        message: String(message || ''),
        senderId: senderId ? String(senderId) : undefined,
        ratePerPart: typeof ratePerPart === 'number' ? ratePerPart : undefined,
        duplicateWindowMinutes:
          typeof duplicateWindowMinutes === 'number' ? duplicateWindowMinutes : 5,
        referenceId: referenceId ? String(referenceId) : undefined,
        smsOptOut: Boolean(smsOptOut),
        customApiUrl: customApiUrl ? String(customApiUrl) : undefined,
        customAuthHeader: customAuthHeader ? String(customAuthHeader) : undefined,
      });

      const httpStatus = result.ok ? 200 : result.blockedReason === 'DUPLICATE' ? 409 : 400;
      res.status(httpStatus).json(result);
    } catch (err) {
      res.status(500).json({
        ok: false,
        deliveryStatus: 'FAILED',
        parts: 0,
        cost: 0,
        error: err instanceof Error ? err.message : 'Backend SMS send failure',
      });
    }
  });

  // Send Bulk SMS with Confirmation Check, Opt-Out Filter & Duplicate Prevention
  app.post('/api/sms/send-bulk', async (req, res) => {
    try {
      const {
        providerId,
        senderId,
        ratePerPart,
        duplicateWindowMinutes,
        confirmed,
        recipients,
        customApiUrl,
        customAuthHeader,
      } = req.body || {};

      if (!confirmed) {
        return res.status(400).json({
          ok: false,
          error: 'Bulk SMS পাঠানোর আগে নিশ্চিতকরণ (Confirmation) প্রয়োজন।',
        });
      }

      if (!Array.isArray(recipients) || recipients.length === 0) {
        return res.status(400).json({
          ok: false,
          error: 'কমপক্ষে একজন প্রাপক নির্বাচন করুন।',
        });
      }

      const results: Array<{
        custId?: number;
        custName?: string;
        to: string;
        message: string;
        referenceId?: string;
        ok: boolean;
        blockedReason?: string;
        provider: string;
        normalizedTo?: string;
        providerMessageId?: string;
        deliveryStatus: string;
        isUnicode: boolean;
        parts: number;
        cost: number;
        rawResponse?: string;
        error?: string;
      }> = [];

      let sentCount = 0;
      let failedCount = 0;
      let duplicateCount = 0;
      let optOutCount = 0;
      let totalCost = 0;

      for (const rec of recipients) {
        const sendRes = await centralSmsGateway.sendSingle({
          providerId,
          to: String(rec?.to || ''),
          message: String(rec?.message || ''),
          senderId: senderId ? String(senderId) : undefined,
          ratePerPart: typeof ratePerPart === 'number' ? ratePerPart : undefined,
          duplicateWindowMinutes:
            typeof duplicateWindowMinutes === 'number' ? duplicateWindowMinutes : 5,
          referenceId: rec?.referenceId ? String(rec.referenceId) : undefined,
          smsOptOut: Boolean(rec?.smsOptOut),
          customApiUrl: customApiUrl ? String(customApiUrl) : undefined,
          customAuthHeader: customAuthHeader ? String(customAuthHeader) : undefined,
        });

        if (sendRes.ok) {
          sentCount += 1;
          totalCost += sendRes.cost || 0;
        } else {
          failedCount += 1;
          if (sendRes.blockedReason === 'DUPLICATE') duplicateCount += 1;
          if (sendRes.blockedReason === 'OPT_OUT') optOutCount += 1;
        }

        results.push({
          custId: rec?.custId,
          custName: rec?.custName,
          to: String(rec?.to || ''),
          message: String(rec?.message || ''),
          referenceId: rec?.referenceId ? String(rec.referenceId) : undefined,
          ...sendRes,
        });
      }

      return res.json({
        ok: sentCount > 0,
        total: recipients.length,
        sentCount,
        failedCount,
        duplicateCount,
        optOutCount,
        totalCost: Math.round(totalCost * 100) / 100,
        results,
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Bulk SMS server error',
      });
    }
  });

  const httpServer = http.createServer(app);
  let viteServer: { close: () => Promise<void> } | null = null;

  // Dev Vite middleware OR Production static serving
  if (process.env.NODE_ENV !== 'production') {
    const viteReady = (async () => {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        },
        appType: 'spa',
      });
      viteServer = vite;
      return vite;
    })();

    viteReady.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });

    app.use(async (req, res, next) => {
      try {
        const vite = await viteReady;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`Server running on http://${HOST}:${PORT}`);
  });

  const shutdown = async () => {
    try {
      if (viteServer) {
        await viteServer.close();
      }
    } catch {
      // ignore close error
    }
    httpServer.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
