const LiveJobCache = require('../models/LiveJobCache');
const ApiUsage = require('../models/ApiUsage');

module.exports = {
  getCache: (key) => LiveJobCache.findOne({ key }).lean(),
  setCache: (key, doc) => LiveJobCache.findOneAndUpdate({ key }, { key, ...doc }, { upsert: true, new: true }),
  getUsage: async () => { const d = await ApiUsage.findOne({ provider: 'adzuna' }).lean(); return d ? d.calls : 0; },
  incUsage: () => ApiUsage.findOneAndUpdate({ provider: 'adzuna' }, { $inc: { calls: 1 } }, { upsert: true, new: true }),
};
