import { expect, test, type Page } from '@playwright/test';

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  await page.goto('./');
  await expect(page.getByTestId('saldo-total')).toBeVisible();
});

test.afterEach(async () => {
  expect(errors, errors.join('\n')).toEqual([]);
});

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/telas/${test.info().project.name}-${name}.png`, fullPage: false });

async function setBalance(page: Page, account: string, value: string) {
  await page.goto('./#/mais/contas');
  await page.getByRole('button', { name: new RegExp(account) }).click();
  await page.locator('input[name="saldo"]').fill(value);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Conta salva')).toBeVisible();
}

async function newTx(page: Page, o: { type?: 'Despesa' | 'Receita' | 'Transferência'; value: string; desc?: string; cat?: string; paid?: boolean; repeat?: 'Parcelado' | 'Fixo'; parcelas?: string }) {
  await page.getByRole('button', { name: 'Novo lançamento' }).click();
  const dlg = page.getByRole('dialog');
  if (o.type) await dlg.getByRole('tab', { name: o.type, exact: true }).click();
  await dlg.getByLabel('Valor', { exact: true }).fill(o.value);
  if (o.desc) await dlg.locator('input[name="descricao"]').fill(o.desc);
  if (o.cat) await dlg.getByRole('radio', { name: new RegExp(o.cat) }).click();
  if (o.paid === false) await dlg.locator('.toggle').first().click();
  if (o.repeat) await dlg.getByRole('tab', { name: o.repeat }).click();
  if (o.parcelas) await dlg.locator('input[name="parcelas"]').fill(o.parcelas);
  await dlg.getByRole('button', { name: 'Salvar' }).click();
  await expect(dlg).toBeHidden();
}

test('primeiro uso mostra boas-vindas e saldo zerado', async ({ page }) => {
  await expect(page.getByText('Bem-vinda ao Meu Bolso')).toBeVisible();
  await expect(page.getByTestId('saldo-total')).toHaveText('R$ 0,00');
  await shot(page, '01-inicio-vazio');
});

test('fluxo completo: conta, despesa, receita, extrato e saldo', async ({ page }) => {
  await setBalance(page, 'Conta corrente', '1.500,00');
  await page.goto('./#/');
  await expect(page.getByTestId('saldo-total')).toHaveText('R$ 1.500,00');

  await page.getByRole('button', { name: 'Novo lançamento' }).click();
  await shot(page, '02-novo-lancamento');
  await page.getByRole('button', { name: 'Fechar' }).click();

  await newTx(page, { value: '45,90', desc: 'Supermercado', cat: 'Mercado' });
  await expect(page.getByText('Despesa salva')).toBeVisible();
  await expect(page.getByTestId('saldo-total')).toHaveText('R$ 1.454,10');

  await newTx(page, { type: 'Receita', value: '3200', desc: 'Salário', cat: 'Salário', paid: false });
  await expect(page.getByTestId('saldo-total')).toHaveText('R$ 1.454,10'); // pendente não entra no saldo

  await newTx(page, { type: 'Transferência', value: '100', desc: 'Saque' });
  await expect(page.getByTestId('saldo-total')).toHaveText('R$ 1.454,10'); // transferência não muda o total

  await shot(page, '03-inicio-com-dados');

  await page.getByRole('link', { name: 'Extrato' }).click();
  await expect(page.getByText('Supermercado')).toBeVisible();
  await expect(page.getByText('a receber')).toBeVisible();
  await shot(page, '04-extrato');

  // marcar o salário como recebido
  await page.getByRole('button', { name: 'Marcar como pago' }).first().click();
  await page.goto('./#/');
  await expect(page.getByTestId('saldo-total')).toHaveText('R$ 4.654,10');

  // continua salvo depois de recarregar
  await page.reload();
  await expect(page.getByTestId('saldo-total')).toHaveText('R$ 4.654,10');
});

test('parcelado cria uma parcela por mês', async ({ page }) => {
  await newTx(page, { value: '300', desc: 'Celular', cat: 'Compras', repeat: 'Parcelado', parcelas: '3' });
  await expect(page.getByText('3 parcelas de R$ 100,00 criadas')).toBeVisible();
  await page.getByRole('link', { name: 'Extrato' }).click();
  await expect(page.getByText('Celular 1/3')).toBeVisible();
  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await expect(page.getByText('Celular 2/3')).toBeVisible();
});

test('fixo mensal aparece em Planejar e nos próximos meses', async ({ page }) => {
  await newTx(page, { value: '120', desc: 'Internet', cat: 'Contas da casa', repeat: 'Fixo' });
  await page.getByRole('link', { name: 'Planejar' }).click();
  await page.getByRole('tab', { name: 'Fixos' }).click();
  await expect(page.getByText('Internet')).toBeVisible();
  await expect(page.getByText(/todo mês/)).toBeVisible();
});

test('orçamento e meta', async ({ page }) => {
  await newTx(page, { value: '90', desc: 'Feira', cat: 'Mercado' });
  await page.getByRole('link', { name: 'Planejar' }).click();
  await page.getByRole('button', { name: 'Criar orçamento' }).click();
  await page.locator('select[name="categoria"]').selectOption({ label: '🛒 Mercado' });
  await page.locator('input[name="limite"]').fill('100');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Ainda pode gastar R$ 10,00')).toBeVisible();

  await page.getByRole('tab', { name: 'Metas' }).click();
  await page.getByRole('button', { name: 'Criar meta' }).click();
  await page.locator('input[name="nome"]').fill('Reserva de emergência');
  await page.locator('input[name="alvo"]').fill('10.000');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('button', { name: 'Guardar / retirar' }).click();
  await page.locator('input[name="valor"]').fill('2500');
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.locator('.goal .pct')).toHaveText('25%');
  await shot(page, '05-planejar-metas');
});

test('atalho da Siri abre o lançamento preenchido', async ({ page }) => {
  await page.goto('./#/novo?tipo=despesa&valor=25,90&cat=Mercado&desc=Padaria');
  const dlg = page.getByRole('dialog');
  await expect(dlg.getByLabel('Valor', { exact: true })).toHaveValue('25,90');
  await expect(dlg.locator('input[name="descricao"]')).toHaveValue('Padaria');
  await expect(dlg.getByRole('radio', { name: /Mercado/ })).toHaveAttribute('aria-checked', 'true');
  await dlg.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByTestId('saldo-total')).toHaveText('-R$ 25,90');
});

test('apagar e desfazer', async ({ page }) => {
  await newTx(page, { value: '10', desc: 'Cafezinho', cat: 'Alimentação' });
  await page.getByRole('link', { name: 'Extrato' }).click();
  await page.getByRole('button', { name: 'Editar Cafezinho' }).click();
  await page.getByRole('button', { name: 'Apagar' }).click();
  await page.getByRole('dialog', { name: 'Apagar lançamento?' }).getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByText('Nenhum lançamento aqui')).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByText('Cafezinho')).toBeVisible();
});

test('valida valor vazio', async ({ page }) => {
  await page.getByRole('button', { name: 'Novo lançamento' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('alert')).toHaveText('Informe um valor maior que zero.');
});

test('modo escuro, esconder valores e telas de Mais', async ({ page }) => {
  await page.goto('./#/mais');
  await page.getByRole('tab', { name: 'Escuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'escuro');
  await shot(page, '06-mais-escuro');
  await page.goto('./#/');
  await shot(page, '07-inicio-escuro');
  await page.getByRole('button', { name: 'Esconder valores' }).click();
  await expect(page.getByTestId('saldo-total')).toHaveText('R$ •••••');
  for (const sub of ['contas', 'categorias', 'relatorios', 'sincronizacao', 'backup', 'atalhos']) {
    await page.goto(`./#/mais/${sub}`);
    await expect(page.locator('.page-title')).toBeVisible();
  }
});

test('exporta backup e restaura', async ({ page }, info) => {
  test.skip(info.project.name !== 'computador', 'download testado no computador');
  await newTx(page, { value: '77', desc: 'Para backup', cat: 'Lazer' });
  await page.goto('./#/mais/backup');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar backup' }).click()]);
  const path = await dl.path();
  expect(dl.suggestedFilename()).toMatch(/^meu-bolso-backup-.*\.json$/);
  // apaga tudo localmente e restaura
  await page.evaluate(() => new Promise((r) => { const q = indexedDB.deleteDatabase('meu-bolso'); q.onsuccess = q.onerror = q.onblocked = () => r(null); }));
  await page.reload();
  await page.goto('./#/mais/backup');
  await page.locator('input[type="file"]').setInputFiles(path!);
  await page.getByRole('button', { name: 'Juntar com o que já tenho' }).click();
  await expect(page.getByText('Backup restaurado')).toBeVisible();
  await page.goto('./#/extrato');
  await expect(page.getByText('Para backup')).toBeVisible();
});

test('abre sem internet depois da primeira visita (PWA)', async ({ page, context }, info) => {
  test.skip(info.project.name === 'iphone-16', 'um aparelho basta');
  await page.waitForFunction(async () => !!(await navigator.serviceWorker?.ready));
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('saldo-total')).toBeVisible();
  await newTx(page, { value: '5', desc: 'Offline ok', cat: 'Alimentação' });
  await expect(page.getByText('Despesa salva')).toBeVisible();
  await context.setOffline(false);
});

test('manifest do PWA válido', async ({ request }) => {
  const res = await request.get('./manifest.webmanifest');
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m.display).toBe('standalone');
  expect(m.short_name.length).toBeLessThanOrEqual(12);
  expect(m.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
  for (const p of ['icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'sw.js']) expect((await request.get(`./${p}`)).ok()).toBe(true);
});
