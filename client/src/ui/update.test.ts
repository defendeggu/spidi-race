import { describe, expect, it } from 'vitest';
import { updateView } from './update';

describe('update button in the credits', () => {
  it('installs only after a second click on the offered version', () => {
    expect(updateView({ state: 'idle' }).value).toContain('data-u="check"');
    expect(updateView({ state: 'latest' }).value).not.toContain('data-u="install"');
    const offer = updateView({ state: 'available', version: '2.1.0' }).value;
    expect(offer).toContain('data-u="install"');
    expect(offer).toContain('Version 2.1.0 installieren');
  });

  it('offers no button while loading and a new try after an error', () => {
    const loading = updateView({ state: 'loading', percent: 41.6 }).value;
    expect(loading).toContain('42 %');
    expect(loading).not.toContain('<button');
    expect(updateView({ state: 'checkFailed' }).value).toContain('data-u="check"');
    expect(updateView({ state: 'installFailed' }).value).toContain('data-u="check"');
  });

  it('asks for the password in the Docker version', () => {
    const v = updateView({ state: 'password', version: '2.3.0' }).value;
    expect(v).toContain('type="password"');
    expect(v).toContain('Version 2.3.0 installieren');
    expect(updateView({ state: 'password', version: '2.3.0', problem: 'wrong' }).value).toContain('stimmt nicht');
    expect(updateView({ state: 'setup' }).value).not.toContain('<button');
  });

  it('escapes the version from the network', () => {
    expect(updateView({ state: 'available', version: '<b>' }).value).not.toContain('<b>');
  });
});
