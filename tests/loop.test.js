import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cloneCount, normalize, pathFits, placement, steps } from '../src/scripts/loop.js';

const row = (count, size = 300, gap = 20) => Array.from({ length: count }, (item, index) => ({ start: index * (size + gap), end: index * (size + gap) + size }));

const view = 940;

test('the loop condition', () => {
	// The slides can loop with no clones only if the period is at least the viewport plus the largest slide
	assert.equal(cloneCount(1920, view, 300), 0);
	assert.equal(cloneCount(1240, view, 300), 0);
	assert.equal(cloneCount(1239, view, 300), 1);
	assert.equal(cloneCount(960, view, 300), 1);
});

test('clone count', () => {
	assert.equal(cloneCount(960, view, 300), 1);
	assert.equal(cloneCount(3200, view, 300), 0);
	assert.equal(cloneCount(320, view, 300), 3);
	assert.equal(cloneCount(0, view, 300), 0);
});

test('placement at rest: each visible slide is at its correct copy', () => {
	const slides = row(6),
		length = 1920;

	assert.deepEqual(placement(slides, 0, 0, view, length), [0, 0, 0, 0, 0, -1]);

	// At each location, the slides that show cover the viewport with no gap
	for (let location = 0; location > -length; location -= 37) {
		const list = placement(slides, location, location, view, length).map((k, index) => slides[index].start + k * length + location);
		for (let point = 0; point < view; point += 10) {
			assert.ok(list.some((start) => start <= point + 20 && start + 300 >= point), 'gap at ' + point + ', location ' + location);
		}
	}
});

test('path test', () => {
	const slides = row(6);

	assert.equal(pathFits(slides, 0, -320, view, 1920), true);
	assert.equal(pathFits(slides, 0, -1000, view, 1920), false);
});

test('steps match the placement at each location of a long motion', () => {
	const slides = row(6),
		length = 1920;

	// The first two motions are an auto scroll iteration: one period
	for (const [from, to, offset] of [[-100, -2020, 0], [-100, 1820, 0], [-100, -4100, 0], [-100, 3900, 0], [-500, -2300, -30]]) {
		const list = steps(slides, from, to, view, length, offset);

		for (let progress = 0; progress <= 1; progress += 0.01) {
			const location = from + (to - from) * progress,
				expected = placement(slides, location, location, view, length, offset);
			list.forEach((shifts, index) => {
				const k = shifts.findLast(([at]) => at <= progress)[1];
				// At a step, the slide is out of view, so both copies are correct there
				const near = shifts.some(([at]) => at && Math.abs(at - progress) < 0.006);
				assert.ok(k === expected[index] || near, 'slide ' + index + ' at ' + progress.toFixed(2));
			});
		}
		// The steps are in order, and at a step, the slide is out of view at its old and its new place
		list.forEach((shifts, slide) => shifts.forEach(([at, k], index) => {
			assert.ok(index ? at > 0 && at < 1 && at >= shifts[index - 1][0] : at === 0);
			if (index) {
				const location = from + (to - from) * at;
				[shifts[index - 1][1], k].forEach((copy) => {
					const start = slides[slide].start + copy * length + location;
					assert.ok(start + 300 <= offset || start >= offset + view, 'slide ' + slide + ' shows at its step ' + at.toFixed(3));
				});
			}
		}));
	}
});

test('normalize', () => {
	assert.equal(normalize(0, 1920), 0);
	assert.equal(normalize(-1920, 1920), 0);
	assert.equal(normalize(-2000, 1920), -80);
	assert.equal(normalize(100, 1920), -1820);
});

test('placement with an offset: the window moves with the visible area', () => {
	const slides = row(6),
		length = 1920;

	// A visible area of 1920 px that starts 600 px before the viewport
	assert.deepEqual(placement(slides, 0, 0, 1920, length, -600), [0, 0, 0, 0, -1, -1]);
});
