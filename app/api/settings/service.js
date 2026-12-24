const Settings = require('./model')

async function get(ownerId, section) {
  const settings = await Settings.findOne({ ownerId }) || new Settings({ ownerId })
  return settings[section]
}

async function update(ownerId, section, data) {
  const fields = {}
  for (const key of Object.keys(Settings.schema.tree[section])) {
    if (data[key] !== undefined) fields[section + '.' + key] = data[key]
  }
  const settings = await Settings.findOneAndUpdate({ ownerId }, { $set: fields },
    { upsert: true, new: true, runValidators: true })
  return settings[section]
}

module.exports = { get, update }
