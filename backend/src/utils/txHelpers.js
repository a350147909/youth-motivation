function txUpdate(instance, data, t) {
  return t ? instance.update(data, { transaction: t }) : instance.update(data)
}

module.exports = { txUpdate }