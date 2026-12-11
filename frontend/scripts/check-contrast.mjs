import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.scss', import.meta.url), 'utf8');
const metabase = readFileSync(new URL('../../scripts/bootstrap-metabase.ps1', import.meta.url), 'utf8');

function token(name) {
  const value = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
  if (!value) throw new Error(`Token de cor ausente: ${name}`);
  return value;
}

function luminance(hex) {
  const channels = hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255);
  const [red, green, blue] = channels.map(value => value <= 0.04045
    ? value / 12.92
    : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function check(label, foreground, background, minimum) {
  const a = luminance(foreground);
  const b = luminance(background);
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  if (ratio < minimum) throw new Error(`${label}: ${ratio.toFixed(2)}:1 < ${minimum}:1`);
  console.log(`${label}: ${ratio.toFixed(2)}:1`);
}

const white = '#ffffff';
check('Texto principal / superfície', token('text'), token('surface'), 4.5);
check('Texto secundário / branco', token('text-muted'), white, 4.5);
check('Texto secundário / superfície', token('text-muted'), token('surface'), 4.5);
check('Ação principal / branco', white, token('brand'), 4.5);
check('Acento / fundo suave', token('brand'), token('brand-soft'), 4.5);
check('Foco / branco', token('focus'), white, 3);
check('Foco / superfície', token('focus'), token('surface'), 3);
check('Erro / branco', token('danger'), white, 4.5);

const palette = metabase.match(/\$chartColors\s*=\s*@\(([\s\S]*?)\)/)?.[1];
const chartColors = palette?.match(/#[0-9a-fA-F]{6}/g) ?? [];
if (chartColors.length !== 10 || new Set(chartColors).size !== 10) {
  throw new Error('O painel precisa de dez cores distintas para os dez gráficos.');
}
chartColors.forEach((color, index) => check(`Gráfico ${index + 1} / branco`, color, white, 3));
