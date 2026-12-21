const test = require('node:test');
const assert = require('node:assert/strict');
const CustodyEvent = require('../models/CustodyEvent');

test('custody events refuse updates and deletes at the model layer', async () => {
  await assert.rejects(CustodyEvent.updateOne({ shipmentId: 'x' }, { body: 'y' }).exec(), /write-once/);
  await assert.rejects(CustodyEvent.deleteOne({ shipmentId: 'x' }).exec(), /write-once/);
  await assert.rejects(CustodyEvent.findOneAndUpdate({ shipmentId: 'x' }, { body: 'y' }).exec(), /write-once/);
});

test('saving an already stored custody event is refused', async () => {
  const doc = CustodyEvent.hydrate({ shipmentId: 'x', eventNo: 1, body: '{}', prevHash: '0', hash: '1' });
  await assert.rejects(doc.save(), /write-once/);
});
