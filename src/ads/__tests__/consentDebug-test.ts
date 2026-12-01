import { readConsentDebugSettings } from '../consentDebug';

describe('readConsentDebugSettings', () => {
  it('is off in release builds whatever the environment says', () => {
    expect(readConsentDebugSettings(false, 'EEA', 'ABC')).toBeNull();
  });

  it('is off when no geography is set', () => {
    expect(readConsentDebugSettings(true, undefined, 'ABC')).toBeNull();
    expect(readConsentDebugSettings(true, '', 'ABC')).toBeNull();
  });

  it('maps the geography names, ignoring case and spaces', () => {
    expect(readConsentDebugSettings(true, 'EEA', undefined)?.geography).toBe('EEA');
    expect(readConsentDebugSettings(true, ' eea ', undefined)?.geography).toBe('EEA');
    expect(readConsentDebugSettings(true, 'US_STATE', undefined)?.geography).toBe('REGULATED_US_STATE');
    expect(readConsentDebugSettings(true, 'REGULATED_US_STATE', undefined)?.geography).toBe('REGULATED_US_STATE');
    expect(readConsentDebugSettings(true, 'other', undefined)?.geography).toBe('OTHER');
  });

  it('warns and stays off for an unknown geography', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(readConsentDebugSettings(true, 'MARS', 'ABC')).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('MARS'));
    warn.mockRestore();
  });

  it('splits the test device IDs on commas and drops blanks', () => {
    expect(readConsentDebugSettings(true, 'EEA', ' A1, B2 ,,')?.testDeviceIds).toEqual(['A1', 'B2']);
    expect(readConsentDebugSettings(true, 'EEA', undefined)?.testDeviceIds).toEqual([]);
  });
});
