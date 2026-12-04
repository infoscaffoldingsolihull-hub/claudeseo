// RECEIPT formatting (pure). FBR-style invoice number is SIMULATED.
export function makeReceipt({ station = 'PSO Hyderabad Flagship', address = 'Plot SIM-14, Autobahn Road, Latifabad, Hyderabad, Sindh', date, mpdNo, nozzleNo, gradeName, litres, rate, amount, payment, points = 0, attendant, invoiceSeq = 1, offers = [] }) {
  const d = date instanceof Date ? date : new Date(date || 0);
  const pad = (n) => String(n).padStart(2, '0');
  const inv = `SIM-FBR-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${String(invoiceSeq).padStart(6, '0')}`;
  const lines = [
    'PSO', station, address, '--------------------------------',
    `Date ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}  Time ${pad(d.getHours())}:${pad(d.getMinutes())}`,
    `MPD ${mpdNo}  Nozzle ${nozzleNo}`, `Grade ${gradeName}`,
    `Litres      ${litres.toFixed(2)}`, `Rate PKR/L  ${rate.toFixed(2)}`, `AMOUNT PKR  ${amount.toFixed(2)}`,
    `Paid by ${payment}`, ...offers.map((o) => `Offer: ${o}`), `Fuelink points +${points}`, `Served by ${attendant}`,
    `Invoice ${inv} (SIMULATED)`, 'Scan the QR for your digital receipt', 'Shukriya · شکریہ · مهرباني',
  ];
  return { lines, invoice: inv, litres, amount, rate, gradeName, payment, points, mpdNo, nozzleNo, attendant, qr: `PSO-RECEIPT:${inv}` };
}
/** Receipt check: the receipt matches the pump display and the price board. */
export function checkReceipt(r, display, boardPrice) {
  const issues = [];
  if (Math.abs(Number(display.amount) - r.amount) > 0.005) issues.push('amount differs from the pump display');
  if (Math.abs(Number(display.litres) - r.litres) > 0.005) issues.push('litres differ from the pump display');
  if (Math.abs(boardPrice - r.rate) > 0.005) issues.push('rate differs from the price board');
  if (Math.abs(r.litres * r.rate - r.amount) > 0.6) issues.push('litres × rate does not match the amount');
  return { ok: issues.length === 0, issues };
}
