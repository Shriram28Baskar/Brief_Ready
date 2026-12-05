import { describe, expect, it } from 'vitest';
import { BASE_FIELDS, CHECKLISTS, detectProjectType, missingHint } from '../../src/core/checklists';
import { canonicalDeliverable, deliverableSynonyms } from '../../src/core/rules/deliverables';
import { displayFor, FIELD_LABELS, missingDisplay } from '../../src/core/display';
import { FIELD_KEYS } from '../../src/core/types';

describe('checklists (§6.5)', () => {
  it('base ten fields', () => {
    expect(BASE_FIELDS).toEqual(['deliverable', 'size', 'features', 'content_provider', 'references', 'deadline', 'budget', 'revisions', 'definition_of_done', 'technical_setup']);
  });
  it('per-type extras', () => {
    expect(CHECKLISTS.website).toEqual([...BASE_FIELDS, 'design_style']);
    expect(CHECKLISTS.website).toHaveLength(11);
    expect(CHECKLISTS.mobile_app).toEqual([...BASE_FIELDS, 'platform']);
    expect(CHECKLISTS.web_app).toEqual([...BASE_FIELDS, 'audience']);
    expect(CHECKLISTS.dashboard).toEqual([...BASE_FIELDS, 'data_source', 'audience']);
    expect(CHECKLISTS.creative).toEqual([...BASE_FIELDS, 'platform', 'constraints']);
    expect(CHECKLISTS.general).toEqual(BASE_FIELDS);
  });
  it('has type-specific hints for Missing items', () => {
    expect(missingHint('website', 'technical_setup')).toMatch(/hosting/i);
    expect(missingHint('mobile_app', 'platform')).toMatch(/iOS/);
    expect(missingHint('general', 'budget')).toBeTruthy();
  });
});

describe('detectProjectType', () => {
  const d = (value: string, polarity: 'required' | 'excluded' = 'required') => ({ field: 'deliverable' as const, value, polarity });
  it('maps deliverables to types', () => {
    expect(detectProjectType([d('website')])).toBe('website');
    expect(detectProjectType([d('site')])).toBe('website');
    expect(detectProjectType([d('landing page')])).toBe('website');
    expect(detectProjectType([d('mobile app')])).toBe('mobile_app');
    expect(detectProjectType([d('web app')])).toBe('web_app');
    expect(detectProjectType([d('dashboard')])).toBe('dashboard');
    expect(detectProjectType([d('logo')])).toBe('creative');
    expect(detectProjectType([d('video')])).toBe('creative');
    expect(detectProjectType([])).toBe('general');
  });
  it('ignores excluded deliverables and uses tools as a fallback', () => {
    expect(detectProjectType([d('logo', 'excluded')])).toBe('general');
    expect(detectProjectType([{ field: 'technical_setup', value: 'Power BI', polarity: 'required' }])).toBe('dashboard');
    expect(detectProjectType([{ field: 'technical_setup', value: 'Shopify', polarity: 'required' }])).toBe('website');
  });
});

describe('deliverables', () => {
  it('canonical labels from the closed enum (§6.2)', () => {
    expect(canonicalDeliverable('website')).toBe('Website');
    expect(canonicalDeliverable('Site')).toBe('Website');
    expect(canonicalDeliverable('वेबसाइट')).toBe('Website');
    expect(canonicalDeliverable('online store')).toBe('E-commerce store');
    expect(canonicalDeliverable('CI/CD')).toBe('CI/CD');
    expect(canonicalDeliverable('chatbot')).toBeNull();
  });
  it('synonyms for Layer 1 value matching', () => {
    expect(deliverableSynonyms('website')).toEqual(expect.arrayContaining(['site', 'वेबसाइट']));
    expect(deliverableSynonyms('chatbot')).toEqual([]);
  });
});

describe('display templates', () => {
  it('labels every field', () => {
    for (const f of FIELD_KEYS) expect(FIELD_LABELS[f]).toBeTruthy();
  });
  it('builds display text from field + value only', () => {
    expect(displayFor('deliverable', 'site', { kind: 'text', text: 'site' }, 'required')).toBe('Deliverable: Website');
    expect(displayFor('deliverable', 'chatbot', null, 'required')).toBe('Deliverable: chatbot');
    expect(displayFor('size', '5 pages', { kind: 'count', n: 5, unit: 'page' }, 'required')).toBe('Pages: 5 pages');
    expect(displayFor('size', '3 screens', { kind: 'count', n: 3, unit: 'screen' }, 'required')).toBe('Screens: 3 screens');
    expect(displayFor('deadline', '20 Dec', { kind: 'date', iso: '2026-12-20' }, 'required')).toBe('Deadline: 20 Dec');
    expect(displayFor('features', 'login', null, 'excluded')).toBe('Not wanted: login');
  });
  it('Missing display reads "To be confirmed"', () => {
    expect(missingDisplay('budget', 'general')).toBe('Budget: To be confirmed');
    expect(missingDisplay('size', 'website')).toBe('Pages: To be confirmed');
    expect(missingDisplay('size', 'mobile_app')).toBe('Screens: To be confirmed');
  });
});
