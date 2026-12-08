import { BRAND_THEME } from '../config/constants.js';
import { getDatabaseStatus } from '../config/db.js';

export function getHealth(_req, res) {
  const dbStatus = getDatabaseStatus();
  const isHealthy = dbStatus === 'connected';

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    service: 'kuriconnect-backend',
    status: isHealthy ? 'UP' : 'DEGRADED',
    database: dbStatus,
    theme: {
      palette: 'GREEN_WHITE_FINTECH',
      primaryGreen: BRAND_THEME.primaryGreen,
    },
    timestamp: new Date().toISOString(),
  });
}
