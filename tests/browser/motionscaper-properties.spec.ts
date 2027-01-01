/* SPDX-License-Identifier: AGPL-3.0-only */

import type { Page } from '@playwright/test';
import { expect, test } from './helpers/browser-coverage-fixture.js';
async function menu(page: Page, top: string, command: string): Promise<void> {
	await page.getByRole('menuitem', { name: top, exact: true }).click();
	await page.getByRole('menuitem', { name: command, exact: true }).click();
}

test('property keyframes animate actual rendered pixels and survive undo, clipboard and reopen', async ({ page }: { page: Page }) => {
	await page.goto('/embed/en/'); await menu(page, 'File', 'New Composition');
	await page.getByLabel('Project title', { exact: true }).fill('Keyframe motion');
	await page.getByLabel('Width', { exact: true }).fill('400'); await page.getByLabel('Height', { exact: true }).fill('100');
	await page.getByLabel('Duration in frames', { exact: true }).fill('60');
	await page.getByRole('button', { name: 'Create', exact: true }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
	await menu(page, 'Layer', 'New Rectangle');
	for (const [name, value] of [['Width', '40'], ['Height', '40'], ['Position X', '0'], ['Position Y', '0']] as const) await page.getByLabel(name, { exact: true }).fill(value);
	await page.getByRole('button', { name: 'Create', exact: true }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
	await menu(page, 'Layer', 'Properties and Keyframes'); const dialog = page.getByRole('dialog', { name: 'Properties and Keyframes', exact: true });
	await dialog.getByLabel('Property', { exact: true }).selectOption('transform.position');
	await dialog.getByLabel('Channel', { exact: true }).selectOption('0');
	for (const [position, value] of [['0', '0'], ['30', '300']] as const) {
		await dialog.getByLabel('Keyframe frame', { exact: true }).fill(position); await dialog.getByLabel('Keyframe value', { exact: true }).fill(value);
		await dialog.getByRole('button', { name: 'Set Keyframe', exact: true }).click();
	}
	await expect(dialog.locator('[data-motion-keyframe-row]')).toHaveCount(2);
	await dialog.getByRole('checkbox', { name: 'Keyframe 0', exact: true }).check();
	await dialog.getByLabel('Interpolation', { exact: true }).selectOption('eased');
	await dialog.getByRole('button', { name: 'Apply Interpolation', exact: true }).click();
	await expect(dialog.locator('[data-motion-keyframe-row]').first()).toHaveAttribute('data-motion-interpolation', 'eased');
	await expect(page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).last()).toBeEnabled(); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0); await menu(page, 'View', 'Composition Preview');
	const preview = page.getByRole('dialog', { name: 'Composition Preview', exact: true }); const canvas = preview.locator('canvas');
	await expect(canvas).toHaveAttribute('data-motion-frame', '0'); await preview.getByLabel('Frame', { exact: true }).fill('15');
	await expect(canvas).toHaveAttribute('data-motion-frame', '15');
	const pixels = await canvas.evaluate((element: HTMLCanvasElement) => {
		const context = element.getContext('2d')!; return [Array.from(context.getImageData(160, 10, 1, 1).data), Array.from(context.getImageData(10, 10, 1, 1).data)];
	});
	expect(pixels).toEqual([[74, 128, 255, 255], [0, 0, 0, 0]]);
	await expect(page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).last()).toBeEnabled(); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0); await menu(page, 'Layer', 'Properties and Keyframes');
	await dialog.getByLabel('Property', { exact: true }).selectOption('transform.position');
	await dialog.getByRole('checkbox', { name: 'Keyframe 0', exact: true }).check();
	await dialog.getByRole('checkbox', { name: 'Keyframe 30', exact: true }).check();
	await dialog.getByRole('button', { name: 'Copy Keyframes', exact: true }).click();
	await dialog.getByLabel('Keyframe frame', { exact: true }).fill('15');
	await dialog.getByRole('button', { name: 'Paste Keyframes', exact: true }).click();
	await expect(dialog.locator('[data-motion-keyframe-row]')).toHaveCount(4);
	await dialog.getByRole('button', { name: 'Undo', exact: true }).click(); await expect(dialog.locator('[data-motion-keyframe-row]')).toHaveCount(2);
	await expect(page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).last()).toBeEnabled(); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0); await menu(page, 'File', 'Save'); await expect(page.locator('[data-motion-save-status]')).toHaveText('Saved on this device');
	await page.reload(); await menu(page, 'File', 'Project Library'); await page.getByRole('button', { name: 'Keyframe motion', exact: true }).click();
	await menu(page, 'Layer', 'Properties and Keyframes'); await dialog.getByLabel('Property', { exact: true }).selectOption('transform.position');
	await expect(dialog.locator('[data-motion-keyframe-row]')).toHaveCount(2);
	await expect(dialog.locator('[data-motion-keyframe-row]').first()).toHaveAttribute('data-motion-interpolation', 'eased');
});

test('value and speed graphs support keyboard and pointer edits as single undo steps', async ({ page }: { page: Page }) => {
	await page.goto('/embed/en/'); await menu(page, 'File', 'New Composition');
	await page.getByLabel('Duration in frames', { exact: true }).fill('60'); await page.getByRole('button', { name: 'Create', exact: true }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0); await menu(page, 'Layer', 'New Rectangle');
	await page.getByRole('button', { name: 'Create', exact: true }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
	await menu(page, 'Layer', 'Properties and Keyframes'); const dialog = page.getByRole('dialog', { name: 'Properties and Keyframes', exact: true });
	for (const [position, value] of [['0', '0'], ['30', '300']] as const) {
		await dialog.getByLabel('Keyframe frame', { exact: true }).fill(position); await dialog.getByLabel('Keyframe value', { exact: true }).fill(value);
		await dialog.getByRole('button', { name: 'Set Keyframe', exact: true }).click();
	}
	const graph = dialog.locator('[data-motion-property-graph]'); await expect(graph).toBeVisible();
	const last = graph.locator('[data-motion-key-point="30/1"]'); await last.focus(); await page.keyboard.press('ArrowRight');
	await expect(dialog.getByRole('checkbox', { name: 'Keyframe 31', exact: true })).toBeVisible();
	await expect(dialog.getByRole('button', { name: 'Close', exact: true }).last()).toBeEnabled();
	await page.keyboard.press('ArrowRight'); await expect(dialog.getByRole('checkbox', { name: 'Keyframe 32', exact: true })).toBeVisible();
	await dialog.getByRole('button', { name: 'Undo', exact: true }).click();
	await dialog.getByRole('button', { name: 'Undo', exact: true }).click(); await expect(last).toBeVisible();
	await expect(dialog.getByRole('button', { name: 'Close', exact: true }).last()).toBeEnabled();
	const box = (await graph.boundingBox())!, point = (await last.boundingBox())!;
	await page.mouse.move(point.x + point.width / 2, point.y + point.height / 2); await page.mouse.down();
	await page.mouse.move(point.x + point.width / 2 + box.width * (640 / 720) / 4, point.y + point.height / 2, { steps: 6 }); await page.mouse.up();
	await expect(dialog.getByRole('checkbox', { name: 'Keyframe 45', exact: true })).toBeVisible();
	await dialog.getByRole('button', { name: 'Undo', exact: true }).click(); await expect(last).toBeVisible();
	await last.scrollIntoViewIfNeeded(); const cancelPoint = (await last.boundingBox())!;
	await page.mouse.move(cancelPoint.x + cancelPoint.width / 2, cancelPoint.y + cancelPoint.height / 2); await page.mouse.down();
	await page.mouse.move(cancelPoint.x + 30, cancelPoint.y + 10); await graph.dispatchEvent('pointercancel', { pointerId: 1 }); await page.mouse.up();
	const redo = dialog.getByRole('button', { name: 'Redo', exact: true });
	await expect(last).toBeVisible(); await expect(redo).toBeEnabled();
	await dialog.getByLabel('Keyframe frame', { exact: true }).fill('30');
	await dialog.getByLabel('Keyframe value', { exact: true }).fill('300');
	const setKey = dialog.getByRole('button', { name: 'Set Keyframe', exact: true });
	await setKey.click();
	await expect(setKey).toBeEnabled();
	await expect(redo).toBeEnabled();
	await dialog.getByRole('checkbox', { name: 'Keyframe 30', exact: true }).check();
	await dialog.getByLabel('Move by frames', { exact: true }).fill('0/3');
	const move = dialog.getByRole('button', { name: 'Move', exact: true });
	await move.click();
	await expect(move).toBeEnabled();
	await expect(last).toBeVisible();
	await expect(redo).toBeEnabled();
	await redo.click();
	await expect(dialog.getByRole('checkbox', { name: 'Keyframe 45', exact: true })).toBeVisible();
	await dialog.getByRole('button', { name: 'Undo', exact: true }).click();
	await expect(last).toBeVisible();
	await dialog.getByRole('checkbox', { name: 'Keyframe 30', exact: true }).uncheck();
	await dialog.getByRole('checkbox', { name: 'Keyframe 0', exact: true }).check();
	await dialog.getByLabel('Interpolation', { exact: true }).selectOption('bezier');
	const controlFrame = dialog.getByLabel('First control frame', { exact: true });
	const controlValue = dialog.getByLabel('First control value', { exact: true });
	const apply = dialog.getByRole('button', { name: 'Apply Interpolation', exact: true });
	const segment = dialog.locator('[data-motion-keyframe-row]').first();
	await expect(controlFrame).toHaveValue('10');
	await controlFrame.fill('');
	await expect(controlFrame).toHaveValue('');
	await apply.click();
	await expect(dialog.getByRole('alert')).toContainText('Use a whole number or an exact fraction');
	await expect(segment).toHaveAttribute('data-motion-interpolation', 'linear');
	await controlFrame.fill('10');
	await controlValue.fill('');
	await expect(controlValue).toHaveValue('');
	await apply.click();
	await expect(dialog.getByRole('alert')).toContainText('Enter a finite number');
	await expect(segment).toHaveAttribute('data-motion-interpolation', 'linear');
	await controlValue.fill('100');
	await apply.click();
	await expect(segment).toHaveAttribute('data-motion-interpolation', 'bezier');
	await dialog.getByLabel('Graph view', { exact: true }).selectOption('speed');
	const handle = graph.locator('[data-motion-graph-handle="0-1"]'); await expect(handle).toHaveAttribute('data-motion-ordinate', '300');
	await expect(dialog.getByRole('button', { name: 'Close', exact: true }).last()).toBeEnabled(); await handle.focus(); await page.keyboard.press('ArrowUp');
	await expect(handle).toHaveAttribute('data-motion-ordinate', '301');
	await dialog.getByRole('button', { name: 'Undo', exact: true }).click(); await expect(handle).toHaveAttribute('data-motion-ordinate', '300');
	await expect(dialog.getByRole('alert')).toHaveCount(0);
});
