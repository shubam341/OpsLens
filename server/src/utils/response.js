exports.ok = (res, data, extra = {}, status = 200) =>
  res.status(status).json({ success: true, ...extra, data });
exports.created = (res, data, extra = {}) => exports.ok(res, data, extra, 201);
