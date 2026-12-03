import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { buildVoiceCatalog, normalizeIndonesianTts } from '../src/audio/voiceCatalog.ts';
import { formatLabel, getWorldById, READING_WORLDS } from '../src/curriculum/readingData.ts';

test('all five Indonesian worlds and vehicle mini-games exist with kid-friendly steps', () => {
  assert.equal(READING_WORLDS.length, 5);
  assert.deepEqual(
    READING_WORLDS.map((w) => w.id),
    ['huruf', 'sukukata', 'kata', 'roket', 'pesawat'],
  );
  assert.equal(getWorldById('roket').mode, 'rocket');
  assert.equal(getWorldById('pesawat').mode, 'plane');

  for (const world of READING_WORLDS) {
    assert.ok(world.steps.length >= 6, `${world.id} should have at least 6 steps`);
    assert.ok(world.introSpeech.length > 0);
    assert.ok(world.victorySpeech.length > 0);
  }
});

test('every reading step has exactly one correct choice and unique tile labels', () => {
  for (const world of READING_WORLDS) {
    for (const step of world.steps) {
      assert.ok(step.options.length >= 2 && step.options.length <= 3, `step ${step.id} should have 2-3 options`);

      const correctOptions = step.options.filter((o) => o.isCorrect);
      assert.equal(correctOptions.length, 1, `step ${step.id} must have exactly 1 correct tile`);
      assert.equal(correctOptions[0].label, step.targetLabel, `step ${step.id} correct tile matches targetLabel`);

      const uniqueLabels = new Set(step.options.map((o) => o.label));
      assert.equal(uniqueLabels.size, step.options.length, `step ${step.id} has duplicate option labels`);
    }
  }
});

test('Pulau Rakit Kata syllable parts match full words and active target', () => {
  const kataWorld = getWorldById('kata');
  for (const step of kataWorld.steps) {
    assert.ok(step.wordParts && step.wordParts.length >= 2, `step ${step.id} missing wordParts`);
    assert.equal(step.wordParts.join(''), step.word, `step ${step.id} wordParts must spell word`);
    assert.ok(step.activePartIndex !== undefined);
    assert.equal(step.wordParts[step.activePartIndex], step.targetLabel);
  }
});

test('formatLabel handles uppercase and lowercase cleanly', () => {
  assert.equal(formatLabel('BA', 'upper'), 'BA');
  assert.equal(formatLabel('BA', 'lower'), 'ba');
  assert.equal(formatLabel('Bola', 'upper'), 'BOLA');
  assert.equal(formatLabel('Bola', 'lower'), 'bola');
});

test('voice catalog normalizes Indonesian syllables and has all generated MP3 clips', () => {
  assert.equal(
    normalizeIndonesianTts('Ayo cari balok... BI! B, I... BI!'),
    'Ayo cari balok... bi! be, i... bi!',
  );

  const clips = buildVoiceCatalog();
  assert.ok(clips.length >= 70);

  const voiceDir = path.resolve(process.cwd(), 'public', 'audio', 'voice');
  for (const clip of clips) {
    const filePath = path.join(voiceDir, `${clip.id}.mp3`);
    const stat = statSync(filePath);
    assert.ok(stat.size > 500, `Voiceover MP3 ${clip.id}.mp3 should be non-empty`);
  }
});
