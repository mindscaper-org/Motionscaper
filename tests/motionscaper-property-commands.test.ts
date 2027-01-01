/* SPDX-License-Identifier: AGPL-3.0-only */

import assert from 'node:assert/strict';
import test from 'node:test';
import { createMotionscaperPropertyCommands, type MotionscaperPropertyEdit } from '../src/motionscaper/editor-property-commands.ts';
import { createMotionLayer, createMotionscaperProject } from '../src/motionscaper/editor-project.ts';
import { createMotionscaperHistory } from '../src/motionscaper/editor-project-commands.ts';
import { motionColor, motionVector } from '../src/common/editor/motion-property.ts';
import { copyMotionKeyframes } from '../src/common/editor/motion-keyframe-edit.ts';
const r = (num: number, den = 1) => ({ num, den });
function history() {
	const base = createMotionscaperProject({ id: 'properties', title: 'Properties', compositionId: 'main' });
	const layer = createMotionLayer({ id: 'shape', name: 'Shape', durationFrames: 300, content: { kind: 'solid', color: motionColor([1, 0, 0, 1]), size: motionVector([20, 20]) } });
	return createMotionscaperHistory({ ...base, compositions: [{ ...base.compositions[0], layers: [layer] }] });
}

test('M06 property-addressed commands edit one field through one undoable transaction and reject arbitrary paths', () => {
	const h = history(); const initial = h.snapshot().project;
	h.commit(createMotionscaperPropertyCommands({ project: initial, compositionId: 'main', layerId: 'shape', propertyPath: 'transform.position', edit: { type: 'set-key', position: r(12), value: [10, 20, 0] } }));
	const changed = h.snapshot().project.compositions[0].layers[0];
	assert.equal(changed.transform.position.curves[0]!.anchors.length, 1); assert.deepEqual(changed.transform.scale, initial.compositions[0].layers[0].transform.scale);
	assert.throws(() => createMotionscaperPropertyCommands({ project: h.snapshot().project, compositionId: 'main', layerId: 'shape', propertyPath: '__proto__.polluted', edit: { type: 'set-base', value: 1 } }), /missing/iu);
	assert.equal(h.undo(), true); assert.deepEqual(h.snapshot().project.compositions, initial.compositions);
});

test('M06 property paste converts clipboard frame coordinates once using the destination composition rate', () => {
	const h = history(); h.commit(createMotionscaperPropertyCommands({ project: h.snapshot().project, compositionId: 'main', layerId: 'shape', propertyPath: 'transform.opacity', edit: { type: 'set-key', position: r(15), value: 0.5 } }));
	const source = h.snapshot().project.compositions[0].layers[0].transform.opacity;
	const clipboard = copyMotionKeyframes(source, [r(15)], r(24));
	h.commit(createMotionscaperPropertyCommands({ project: h.snapshot().project, compositionId: 'main', layerId: 'shape', propertyPath: 'transform.opacity', edit: { type: 'paste-keys', clipboard, atFrame: r(30), mode: 'merge' } }));
	assert.deepEqual(h.snapshot().project.compositions[0].layers[0].transform.opacity.curve!.anchors.map(({ position }) => position), [r(15), r(30)]);
});

test('unchanged keyframe edits preserve Redo and the exact authored Bezier handles', () => {
	const h = history();
	const commands = (edit: MotionscaperPropertyEdit) => createMotionscaperPropertyCommands({
		project: h.snapshot().project, compositionId: 'main', layerId: 'shape', propertyPath: 'transform.position', edit,
	});
	h.commit(commands({ type: 'set-key', position: r(0), value: [10, 0, 0], channels: [0] }));
	h.commit(commands({ type: 'set-key', position: r(30), value: [20, 0, 0], channels: [0] }));
	h.commit(commands({ type: 'interpolation', fromPosition: r(0), channels: [0], shape: {
		kind: 'bezier', control1: { position: r(10), value: 0.1 }, control2: { position: r(20), value: 19.2 },
	} }));
	h.commit(commands({ type: 'set-base', value: [5, 0, 0] }));
	assert.equal(h.undo(), true);
	const before = h.snapshot().project;
	const property = before.compositions[0].layers[0].transform.position;
	assert.deepEqual(commands({ type: 'move-keys', positions: [r(0)], deltaFrames: r(0, 7), channels: [0] }), []);
	assert.deepEqual(commands({ type: 'set-key', position: r(0), value: [10, 0, 0], channels: [0] }), []);
	assert.deepEqual(commands({ type: 'replace-property', property: structuredClone(property) }), []);
	assert.throws(() => commands({ type: 'move-keys', positions: [r(6)], deltaFrames: r(0), channels: [0] }), /missing/u);
	assert.equal(h.snapshot().project, before);
	assert.equal(h.redo(), true);
	assert.deepEqual(h.snapshot().project.compositions[0].layers[0].transform.position.value, [5, 0, 0]);
});
