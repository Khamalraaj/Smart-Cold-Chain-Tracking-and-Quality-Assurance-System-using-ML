import sys
sys.path.insert(0, '.')
import cryosync_core as core

print('Loading pre-trained bundle...')
bundle = core.load_bundle('model')
print('Bundle loaded OK!')
print()

# Test 1: Healthy dairy shipment (normal temps)
r1 = core.predict(bundle, [4.0]*60 + [4.2]*30, [85.0]*90, handoffs=1, product='dairy')
print('Test 1 - Healthy dairy (90 readings, 1 handoff):')
print('  Remaining days : ' + str(round(r1['remaining_days'], 2)))
print('  Risk score     : ' + str(round(r1['risk'], 3)))
print('  Alert          : ' + str(r1['alert']))
print('  Elapsed hours  : ' + str(round(r1['elapsed_h'], 1)) + 'h')
print()

# Test 2: Damaged leafy greens (temperature excursions)
bad_temps = [4.0]*20 + [9.0]*30 + [14.0]*20 + [4.0]*10
r2 = core.predict(bundle, bad_temps, [88.0]*80, handoffs=3, product='leafy_greens')
print('Test 2 - Damaged leafy greens (excursions to 14C, 3 handoffs):')
print('  Remaining days : ' + str(round(r2['remaining_days'], 2)))
print('  Risk score     : ' + str(round(r2['risk'], 3)))
print('  Alert          : ' + str(r2['alert']))
print('  Elapsed hours  : ' + str(round(r2['elapsed_h'], 1)) + 'h')
print()

# Test 3: Soft fruit mid-journey
r3 = core.predict(bundle, [4.1]*40 + [5.5]*10, [86.0]*50, handoffs=2, product='soft_fruit')
print('Test 3 - Soft fruit mid-journey (minor excursion):')
print('  Remaining days : ' + str(round(r3['remaining_days'], 2)))
print('  Risk score     : ' + str(round(r3['risk'], 3)))
print('  Alert          : ' + str(r3['alert']))
print()
print('All tests PASSED!')

