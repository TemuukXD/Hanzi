import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cleanCedictMeaning, normalizeNumberedPinyin } from './pinyin-normalize.ts';

describe('pinyin-normalize', () => {
  it('converts standard numbered pinyin to Unicode tone marks', () => {
    assert.equal(normalizeNumberedPinyin('zhong1 guo2'), 'zhōng guó');
    assert.equal(normalizeNumberedPinyin('ni3 hao3'), 'nǐ hǎo');
    assert.equal(normalizeNumberedPinyin('xue2 xi2'), 'xué xí');
    assert.equal(normalizeNumberedPinyin('mei4 mei5'), 'mèi mei');
  });

  it('handles ü / v / u: edge cases', () => {
    assert.equal(normalizeNumberedPinyin('lv3'), 'lǚ');
    assert.equal(normalizeNumberedPinyin('nv3'), 'nǚ');
    assert.equal(normalizeNumberedPinyin('lu:4'), 'lǜ');
    assert.equal(normalizeNumberedPinyin('nu:e4'), 'nüè');
    assert.equal(normalizeNumberedPinyin('lv5'), 'lü');
  });

  it('handles neutral tones and erization', () => {
    assert.equal(normalizeNumberedPinyin('ma5'), 'ma');
    assert.equal(normalizeNumberedPinyin('peng2 you5'), 'péng you');
    assert.equal(normalizeNumberedPinyin('yi1 diar3 r5'), 'yī diǎr r');
  });

  it('cleans CC-CEDICT classifier clutter while preserving primary meanings', () => {
    const cleaned = cleanCedictMeaning([
      'cat',
      'CL:隻|只[zhi1],條|条[tiao2]',
      'variant of 貓|猫[mao1]',
      'feline',
    ]);
    assert.equal(cleaned, 'cat; feline');
  });
});
