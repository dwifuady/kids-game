import assert from 'node:assert/strict';
import test from 'node:test';
import { formatLabel, getWorldById, READING_WORLDS } from '../src/curriculum/readingData.ts';

test('all three Indonesian reading worlds exist with kid-friendly steps', () => {
  assert.equal(READING_WORLDS.length, 3);
  assert.deepEqual(
    READING_WORLDS.map((w) => w.id),
    ['huruf', 'sukukata', 'kata'],
  );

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
