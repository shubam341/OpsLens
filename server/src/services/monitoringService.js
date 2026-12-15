/**
 * Simulated monitoring engine.
 *
 * IMPORTANT: Everything produced here is SYNTHETIC. No real infrastructure,
 * cloud provider or APM tool is queried. Readings are generated with a bounded
 * random walk so charts look plausible, and every stored document carries
 * `simulated: true`.
 *
 * Writes only happen when an authorised user calls POST /api/monitoring/simulate
 * (or the seed script) - there is no uncontrolled background writer.
 */
const MonitoringMetric = require('../models/MonitoringMetric');
const Alert = require('../models/Alert');
const Service = require('../models/Service');

const SCENARIOS = ['mixed', 'normal', 'stress', 'outage'];
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const round = (n, d = 1) => Number(n.toFixed(d));

// Deterministic per-service personality so each service has a stable baseline.
function baseline(key) {
  let h = 0;
  for (let i = 0; i < key.length; i += 1) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return {
    cpu: 25 + (h % 25), // 25-49
    memory: 40 + ((h >> 3) % 25), // 40-64
    responseTime: 120 + ((h >> 5) % 180), // 120-299 ms
  };
}

function evaluateHealth(reading, thresholds) {
  const t = thresholds || {};
  const cmp = (value, th) => {
    if (!th) return 'healthy';
    if (value >= th.critical) return 'critical';
    if (value >= th.warning) return 'warning';
    return 'healthy';
  };
  const results = [cmp(reading.cpu, t.cpu), cmp(reading.memory, t.memory), cmp(reading.responseTime, t.responseTime)];
  if (results.includes('critical')) return 'critical';
  if (results.includes('warning')) return 'warning';
  return 'healthy';
}

const HEALTH_TO_STATUS = { healthy: 'Operational', warning: 'Degraded', critical: 'Down' };

function generateReading(service, previous, scenario) {
  const base = baseline(service.key);
  let mode = scenario;
  if (scenario === 'mixed') {
    const roll = Math.random();
    mode = roll < 0.06 ? 'outage' : roll < 0.16 ? 'stress' : 'normal';
  }

  const prev = previous || { cpu: base.cpu, memory: base.memory, responseTime: base.responseTime };
  let cpu;
  let memory;
  let responseTime;
  let uptime;

  if (mode === 'outage') {
    cpu = rand(93, 99.5);
    memory = rand(91, 98);
    responseTime = rand(1600, 3800);
    uptime = rand(92, 97.5);
  } else if (mode === 'stress') {
    cpu = rand(76, 92);
    memory = rand(78, 91);
    responseTime = rand(620, 1150);
    uptime = rand(98.8, 99.8);
  } else {
    // Mean-reverting walk around the service baseline.
    cpu = prev.cpu + (base.cpu - prev.cpu) * 0.35 + rand(-6, 6);
    memory = prev.memory + (base.memory - prev.memory) * 0.2 + rand(-2.5, 2.5);
    responseTime = prev.responseTime + (base.responseTime - prev.responseTime) * 0.35 + rand(-40, 40);
    uptime = rand(99.9, 100);
  }

  const reading = {
    cpu: round(clamp(cpu, 1, 100)),
    memory: round(clamp(memory, 5, 100)),
    responseTime: Math.round(clamp(responseTime, 20, 6000)),
    uptime: round(clamp(uptime, 0, 100), 2),
  };
  reading.health = evaluateHealth(reading, service.thresholds);
  return reading;
}

const METRIC_LABEL = { cpu: 'CPU utilization', memory: 'Memory utilization', responseTime: 'Response time' };
const METRIC_UNIT = { cpu: '%', memory: '%', responseTime: ' ms' };

/** Create alerts for breached thresholds, avoiding duplicates of open ones. */
async function raiseAlerts(service, reading) {
  const created = [];
  for (const metric of ['cpu', 'memory', 'responseTime']) {
    const th = service.thresholds && service.thresholds[metric];
    if (!th) continue;
    let level = null;
    if (reading[metric] >= th.critical) level = 'critical';
    else if (reading[metric] >= th.warning) level = 'warning';
    if (!level) continue;

    const severity = level === 'critical' ? 'Critical' : 'Medium';
    const threshold = th[level];
    // eslint-disable-next-line no-await-in-loop
    const existing = await Alert.findOne({
      service: service._id,
      metric,
      severity,
      acknowledged: false,
      source: 'SIMULATED_MONITORING',
    });
    if (existing) continue;

    // eslint-disable-next-line no-await-in-loop
    const alert = await Alert.create({
      title: `${level === 'critical' ? 'Critical' : 'Elevated'} ${METRIC_LABEL[metric].toLowerCase()} on ${service.name}`,
      description: `${METRIC_LABEL[metric]} reached ${reading[metric]}${METRIC_UNIT[metric]}, above the ${level} threshold of ${threshold}${METRIC_UNIT[metric]}. This is a simulated reading.`,
      severity,
      service: service._id,
      source: 'SIMULATED_MONITORING',
      metric,
      value: reading[metric],
      threshold,
    });
    created.push(alert);
  }
  return created;
}

/**
 * Generate `count` readings per service (oldest first, 5 minutes apart, ending now),
 * persist them, raise alerts for the newest reading, and optionally sync service status.
 */
async function simulate({ services, scenario = 'mixed', count = 1, updateServiceStatus = false }) {
  const results = [];
  let metricsCreated = 0;
  let alertsCreated = 0;
  const now = Date.now();

  for (const service of services) {
    // eslint-disable-next-line no-await-in-loop
    const last = await MonitoringMetric.findOne({ service: service._id }).sort({ timestamp: -1 }).lean();
    let prev = last;
    const docs = [];
    for (let i = 0; i < count; i += 1) {
      const reading = generateReading(service, prev, scenario);
      docs.push({
        service: service._id,
        ...reading,
        simulated: true,
        timestamp: new Date(now - (count - 1 - i) * 5 * 60 * 1000),
      });
      prev = reading;
    }
    // eslint-disable-next-line no-await-in-loop
    await MonitoringMetric.insertMany(docs);
    metricsCreated += docs.length;

    const latest = docs[docs.length - 1];
    // eslint-disable-next-line no-await-in-loop
    const alerts = await raiseAlerts(service, latest);
    alertsCreated += alerts.length;

    let statusChanged = null;
    if (updateServiceStatus) {
      const newStatus = HEALTH_TO_STATUS[latest.health];
      if (newStatus !== service.status) {
        statusChanged = { from: service.status, to: newStatus };
        // eslint-disable-next-line no-await-in-loop
        await Service.updateOne({ _id: service._id }, { status: newStatus });
      }
    }

    results.push({
      service: { id: String(service._id), name: service.name },
      latest: { cpu: latest.cpu, memory: latest.memory, responseTime: latest.responseTime, uptime: latest.uptime, health: latest.health },
      alertsCreated: alerts.length,
      statusChanged,
    });
  }

  return { simulated: true, scenario, readingsPerService: count, metricsCreated, alertsCreated, results };
}

module.exports = { simulate, generateReading, evaluateHealth, SCENARIOS, HEALTH_TO_STATUS, baseline };
