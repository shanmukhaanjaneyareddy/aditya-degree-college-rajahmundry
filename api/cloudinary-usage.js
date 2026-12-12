import { createClient } from '@supabase/supabase-js';

const DEFAULT_ADMIN_EMAIL = 'adityaadmin@aditya.ac.in';
const DEFAULT_ADMIN_PASSWORD = 'admin@123';

async function verifyAdmin(req) {
  const headerAdminId = String(req.headers['x-admin-id'] || '').trim().toLowerCase();
  const headerAdminPassword = String(req.headers['x-admin-password'] || '');
  const envAdminId = String(process.env.VITE_ADMIN_ID || DEFAULT_ADMIN_EMAIL)
    .trim()
    .toLowerCase();
  const envAdminPassword = String(
    process.env.VITE_ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD
  );

  if (
    headerAdminId &&
    headerAdminPassword &&
    headerAdminId === envAdminId &&
    envAdminPassword &&
    headerAdminPassword === envAdminPassword
  ) {
    return true;
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token) return false;

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) return false;

  const supabase = createClient(supabaseUrl, supabaseAnonKey);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return false;

  return data.user.email?.toLowerCase() === envAdminId;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const isAuthorized = await verifyAdmin(req);
  if (!isAuthorized) {
    return res.status(401).json({ error: 'Unauthorized admin session.' });
  }

  const cloudName =
    process.env.CLOUDINARY_CLOUD_NAME || process.env.VITE_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return res.status(500).json({
      error:
        'Missing CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, or CLOUDINARY_API_SECRET in environment variables.',
    });
  }

  try {
    const basicAuth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/usage`,
      {
        headers: {
          Authorization: `Basic ${basicAuth}`,
        },
      }
    );

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload?.error?.message || 'Failed to fetch Cloudinary usage.');
    }

    const storage = payload?.storage || {};
    const credits = payload?.credits || {};

    const usedBytes = Number(storage.usage ?? 0);
    const storageLimitBytes =
      typeof storage.limit === 'number' && storage.limit > 0 ? storage.limit : null;

    const creditsUsed =
      typeof credits.usage === 'number' ? credits.usage : null;
    const creditsLimit =
      typeof credits.limit === 'number' && credits.limit > 0 ? credits.limit : null;
    const creditsRemaining =
      creditsUsed !== null && creditsLimit !== null
        ? Math.max(0, Number((creditsLimit - creditsUsed).toFixed(2)))
        : null;

    let limitBytes = storageLimitBytes;
    const storageCreditsUsage = Number(storage.credits_usage ?? 0);
    if (
      limitBytes === null &&
      creditsLimit !== null &&
      storageCreditsUsage > 0 &&
      usedBytes > 0
    ) {
      limitBytes = Math.round((usedBytes / storageCreditsUsage) * creditsLimit);
    }

    const remainingBytes =
      limitBytes !== null ? Math.max(0, limitBytes - usedBytes) : null;

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      usedBytes,
      limitBytes,
      remainingBytes,
      creditsUsed,
      creditsLimit,
      creditsRemaining,
      plan: payload?.plan || '',
    });
  } catch (err) {
    console.error('Cloudinary usage error:', err);
    return res.status(500).json({
      error: err?.message || 'Failed to retrieve Cloudinary storage usage.',
    });
  }
}