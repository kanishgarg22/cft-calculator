import React, { useState, useCallback } from 'react';
import './App.css';
import {
  Plus,
  Eye,
  Trash2,
  X,
  Calculator,
  Download,
  Search,
  Sun,
  Moon,
  Copy,
  Edit3,
  Mail,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import emailjs from 'emailjs-com';

/* ─────────────────────────────────── Constants ─────────────────────────────────── */
const DEFAULT_ROWS = 7;
const unitOptions = [
  { value: 'inches', label: 'in' },
  { value: 'feet', label: 'ft' },
  { value: 'mm', label: 'mm' },
  { value: 'soot', label: 'st' },
];
const unitLabel = (v) => unitOptions.find((u) => u.value === v)?.label ?? v;
const gstOptions = [
  { value: 0, label: 'No GST' },
  { value: 5, label: 'GST 5%' },
  { value: 18, label: 'GST 18%' },
];
const miscTypes = ['Transport', 'Loading', 'Labor', 'Other'];

/* ─────────────────────────────────── Helpers ─────────────────────────────────── */
const convertToInches = (v, u) => {
  if (v === '' || v === null || isNaN(Number(v))) return 0;
  const n = parseFloat(v);
  return { inches: n, feet: n * 12, mm: n / 25.4, soot: n / 8 }[u] ?? n;
};

const calculateCFT = (l, w, h, lU, wU, hU) => {
  if (!l || !w || !h) return 0;
  const li = convertToInches(l, lU);
  const wi = convertToInches(w, wU);
  const hi = convertToInches(h, hU);
  return (li * wi * hi) / 1728;
};

const formatINR = (num) => {
  const n = Number(num);
  if (!isFinite(n)) return '0.00';
  const x = n.toFixed(2);
  const [i, d] = x.split('.');
  const grouped = i.replace(/(\d)(?=(\d\d)+\d$)/g, '$1,');
  return `${grouped}.${d}`;
};

const rupee = (num) => `\u20B9${formatINR(num)}`; // Unicode for ₹

/* ─────────────────────────────────── Row Component ─────────────────────────────────── */
const Row = React.memo(({ dimension, i, onChange, isEdit, onRemove, onDup }) => {
  const cft = calculateCFT(
    dimension.length,
    dimension.width,
    dimension.height,
    dimension.lengthUnit,
    dimension.widthUnit,
    dimension.heightUnit
  );
  const totCft = cft * (+dimension.quantity || 0);
  const amt = totCft * (+dimension.pricePerCft || 0);
  const set = (k, v) => onChange?.(i, k, v);

  return (
    <tr className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
      <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
        {i + 1}
      </td>
      <td className="px-4 py-2 whitespace-nowrap">
        {isEdit ? (
          <input
            value={dimension.name}
            onChange={(e) => set('name', e.target.value)}
            className="w-full px-2 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm dark:bg-gray-800"
          />
        ) : (
          <span className="text-gray-800 dark:text-gray-200">{dimension.name}</span>
        )}
      </td>
      {['length', 'width', 'height'].map((side) => (
        <td key={side} className="px-4 py-2 whitespace-nowrap">
          {isEdit ? (
            <div className="flex items-center gap-1">
              <input
                value={dimension[side]}
                placeholder={side[0].toUpperCase()}
                onChange={(e) => set(side, e.target.value)}
                className="w-16 px-2 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm dark:bg-gray-800"
              />
              <select
                value={dimension[`${side}Unit`]}
                onChange={(e) => set(`${side}Unit`, e.target.value)}
                className="w-12 px-1 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm dark:bg-gray-800"
              >
                {unitOptions.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <span className="text-gray-800 dark:text-gray-200">
              {dimension[side]} {unitLabel(dimension[`${side}Unit`])}
            </span>
          )}
        </td>
      ))}
      <td className="px-4 py-2 whitespace-nowrap text-right text-sm text-orange-500">
        {Number.isFinite(cft) ? cft.toFixed(4) : '0.0000'}
      </td>
      <td className="px-4 py-2 whitespace-nowrap">
        {isEdit ? (
          <input
            value={dimension.quantity}
            onChange={(e) => set('quantity', e.target.value)}
            className="w-16 px-2 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-right dark:bg-gray-800"
          />
        ) : (
          <span className="block text-right text-gray-800 dark:text-gray-200">
            {dimension.quantity}
          </span>
        )}
      </td>
      <td className="px-4 py-2 whitespace-nowrap">
        {isEdit ? (
          <input
            value={dimension.pricePerCft}
            onChange={(e) => set('pricePerCft', e.target.value)}
            className="w-20 px-2 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-right dark:bg-gray-800"
            placeholder="0"
          />
        ) : (
          <span className="block text-right text-gray-800 dark:text-gray-200">
            {rupee(+dimension.pricePerCft || 0)}
          </span>
        )}
      </td>
      <td className="px-4 py-2 whitespace-nowrap text-right text-sm text-blue-500">
        {Number.isFinite(totCft) ? totCft.toFixed(4) : '0.0000'}
      </td>
      <td className="px-4 py-2 whitespace-nowrap text-right text-sm font-medium text-green-600 dark:text-green-400">
        {rupee(Number.isFinite(amt) ? amt : 0)}
      </td>
      {isEdit && (
        <td className="px-4 py-2 whitespace-nowrap text-right">
          <div className="flex gap-1">
            <button
              onClick={() => onDup?.(i)}
              className="p-1 text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400"
              title="Duplicate row"
            >
              <Copy size={16} />
            </button>
            <button
              onClick={() => onRemove?.(i)}
              className="p-1 text-red-500 hover:text-red-700 dark:hover:text-red-400"
              title="Remove row"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </td>
      )}
    </tr>
  );
});


/* ─────────────────────────────────── Main Component ─────────────────────────────────── */
export default function App() {
  const [records, setRecords] = useState([]);
  const [draft, setDraft] = useState(null);
  const [tab, setTab] = useState('new');
  const [dark, setDark] = useState(false);
  const [gst, setGst] = useState(0);
  const [query, setQuery] = useState('');
  const [view, setView] = useState(null);

  /* ---------- Helpers ---------- */
  const blankRecord = () => ({
    id: Date.now(),
    invoiceNumber: `INV-${Date.now()}`,
    soldToName: '',
    soldByName: '',
    miscExpenses: [],
    gst: 0,
    date: new Date().toLocaleDateString(),
    dimensions: Array.from({ length: DEFAULT_ROWS }, (_, i) => ({
      id: i + 1,
      name: `Item ${i + 1}`,
      length: '',
      width: '',
      height: '',
      lengthUnit: 'inches',
      widthUnit: 'inches',
      heightUnit: 'inches',
      quantity: '1',
      pricePerCft: '',
    })),
  });

  const totals = useCallback((r) => {
    let totalCFT = 0;
    let subtotal = 0;
    (r.dimensions || []).forEach((d) => {
      if (d.length && d.width && d.height) {
        const cft = calculateCFT(
          d.length,
          d.width,
          d.height,
          d.lengthUnit,
          d.widthUnit,
          d.heightUnit
        );
        const qty = +d.quantity || 0;
        const rate = +d.pricePerCft || 0;
        const lineAmt = cft * qty * rate;
        totalCFT += cft * qty;
        subtotal += lineAmt;
      }
    });
    const misc = (r.miscExpenses || []).reduce((s, m) => s + (+m.amount || 0), 0);
    const gstBase = subtotal + misc;
    const gstAmt = gstBase * ((r.gst || 0) / 100);
    const grand = subtotal + misc + gstAmt;
    return { totalCFT, subtotal, misc, gstAmt, grand };
  }, []);

  /* ---------- CRUD ---------- */
  const saveDraft = () => {
    if (!draft) return;
    if (!draft.soldToName || !draft.soldToName.trim()) {
      alert('Please enter Sold To name');
      return;
    }
    const rec = { ...draft, gst };
    rec.displayName = rec.soldToName;
    setRecords((prev) => {
      const exists = prev.findIndex((r) => r.id === rec.id);
      return exists > -1 ? prev.map((r) => (r.id === rec.id ? rec : r)) : [rec, ...prev];
    });
    setDraft(null);
    setTab('records');
  };

  const editRecord = (id) => {
    const rec = records.find((r) => r.id === id);
    if (rec) {
      setDraft({ ...rec });
      setGst(rec.gst || 0);
      setTab('new');
    }
  };

  const deleteRecord = (id) => setRecords((prev) => prev.filter((r) => r.id !== id));

  /* ---------- Dimension Handlers ---------- */
  const changeDim = (idx, field, val) =>
    setDraft((d) => {
      if (!d) return d;
      const dims = (d.dimensions || []).map((dim, i) =>
        i === idx
          ? {
              ...dim,
              [field]:
                ['length', 'width', 'height', 'quantity', 'pricePerCft'].includes(field) &&
                !/^\d*\.?\d*$/.test(val)
                  ? dim[field]
                  : val,
            }
          : dim
      );
      return { ...d, dimensions: dims };
    });

  const addRow = () =>
    setDraft((d) => {
      if (!d) return d;
      const lastDim = d.dimensions?.length > 0 ? d.dimensions[d.dimensions.length - 1] : null;
      const newRow = {
        id: Date.now(),
        name: `Item ${(d.dimensions?.length || 0) + 1}`,
        length: '',
        width: '',
        height: '',
        lengthUnit: lastDim?.lengthUnit || 'inches',
        widthUnit: lastDim?.widthUnit || 'inches',
        heightUnit: lastDim?.heightUnit || 'inches',
        quantity: lastDim?.quantity || '1',
        pricePerCft: lastDim?.pricePerCft || '',
      };
      return { ...d, dimensions: [...(d.dimensions || []), newRow] };
    });

  const dupRow = (i) =>
    setDraft((d) =>
      d
        ? {
            ...d,
            dimensions: [
              ...d.dimensions.slice(0, i + 1),
              { ...d.dimensions[i], id: Date.now() },
              ...d.dimensions.slice(i + 1),
            ],
          }
        : d
    );

  const rmRow = (i) =>
    setDraft((d) => (d ? { ...d, dimensions: d.dimensions.filter((_, idx) => idx !== i) } : d));

  /* ---------- Misc Handlers ---------- */
  const addMisc = () =>
    setDraft((d) =>
      d
        ? {
            ...d,
            miscExpenses: [
              ...(d.miscExpenses || []),
              { id: Date.now(), type: miscTypes[0], amount: '' },
            ],
          }
        : d
    );

  const changeMisc = (i, field, val) =>
    setDraft((d) => {
      if (!d) return d;
      const exps = (d.miscExpenses || []).map((m, idx) => (idx === i ? { ...m, [field]: val } : m));
      return { ...d, miscExpenses: exps };
    });

  const rmMisc = (i) =>
    setDraft((d) =>
      d ? { ...d, miscExpenses: (d.miscExpenses || []).filter((_, idx) => idx !== i) } : d
    );

  /* ---------- EmailJS ---------- */
  const sendEmail = (rec) => {
    const { soldToName, soldByName, date, gst, dimensions, miscExpenses } = rec;
    const t = totals({ ...rec, gst: rec.gst });
    const recipientEmail = prompt("Enter recipient's email:");
    if (!recipientEmail) return;
    const templateParams = {
      to_name: soldToName,
      to_email: recipientEmail,
      from_name: soldByName,
      date,
      gst_rate: `${gst}%`,
      items: (dimensions || [])
        .filter((d) => d.length && d.width && d.height)
        .map((d) => {
          const cft = calculateCFT(
            d.length,
            d.width,
            d.height,
            d.lengthUnit,
            d.widthUnit,
            d.heightUnit
          );
          const amount = cft * (+d.quantity || 0) * (+d.pricePerCft || 0);
          return {
            name: d.name,
            length: `${d.length} ${unitLabel(d.lengthUnit)}`,
            width: `${d.width} ${unitLabel(d.widthUnit)}`,
            height: `${d.height} ${unitLabel(d.heightUnit)}`,
            quantity: d.quantity,
            cft: cft.toFixed(3),
            amount: rupee(amount),
          };
        }),
      subtotal: rupee(t.subtotal),
      gst_amount: rupee(t.gstAmt),
      grand_total: rupee(t.grand),
    };
    if (Array.isArray(miscExpenses) && miscExpenses.length) {
      templateParams.misc_expenses = miscExpenses.map((m) => `${m.type}: ${rupee(+m.amount || 0)}`).join(', ');
    }
    emailjs
      .send(
        'YOUR_EMAILJS_SERVICE_ID',
        'YOUR_EMAILJS_TEMPLATE_ID',
        templateParams,
        'YOUR_EMAILJS_PUBLIC_KEY'
      )
      .then(
        () => alert('Email sent successfully!'),
        (error) => {
          alert('Failed to send email. Please try again.');
          console.error(error);
        }
      );
  };

  /* ---------- PDF ---------- */
  const pdf = (rec) => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  
    // Header
    doc.setFontSize(18);
    doc.text('Invoice', 40, 40);
    doc.setFontSize(10);
    doc.text(`Invoice #: ${rec.invoiceNumber || ''}`, 40, 58);
    doc.text(`Date: ${rec.date}`, doc.internal.pageSize.width - 40, 58, { align: 'right' });
    doc.setFontSize(11);
    doc.text(`Sold To: ${rec.soldToName || ''}`, 40, 80);
    doc.text(`Sold By: ${rec.soldByName || ''}`, 320, 80);
  
    // Table body with "Rs" in Amt
    const body = (rec.dimensions || [])
      .filter((d) => d.length && d.width && d.height)
      .map((d, i) => {
        const cft = calculateCFT(
          d.length,
          d.width,
          d.height,
          d.lengthUnit,
          d.widthUnit,
          d.heightUnit
        );
        const qty = +d.quantity || 0;
        const tot = cft * qty;
        const amt = tot * (+d.pricePerCft || 0);
        return [
          i + 1,
          d.name,
          `${d.length} ${unitLabel(d.lengthUnit)}`,
          `${d.width} ${unitLabel(d.widthUnit)}`,
          `${d.height} ${unitLabel(d.heightUnit)}`,
          qty,
          cft.toFixed(3),
          tot.toFixed(3),
          `Rs ${formatINR(amt)}`, // Use "Rs" instead of ₹
        ];
      });
  
    autoTable(doc, {
      head: [['#', 'Item', 'L', 'W', 'H', 'Qty', 'CFT', 'Tot CFT', 'Amt (Rs)']], // Use "Rs" in header
      body,
      startY: 110,
      styles: { fontSize: 9 },
      headStyles: { fillColor: [22, 160, 133], halign: 'left' },
      columnStyles: {
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right' },
        8: { halign: 'right' },
      },
    });
  
    // Summary with "Rs"
    const t = totals(rec);
    let finalY = (doc.lastAutoTable?.finalY || 200) + 16;
    const summaryData = [
      ['Subtotal', `Rs ${formatINR(t.subtotal)}`],
      ['Miscellaneous', `Rs ${formatINR(t.misc)}`],
      [`GST (${rec.gst}%)`, `Rs ${formatINR(t.gstAmt)}`],
    ];
    autoTable(doc, {
      body: summaryData,
      startY: finalY,
      theme: 'plain',
      margin: { left: doc.internal.pageSize.width - 240 },
      tableWidth: 200,
      styles: { fontSize: 10, cellPadding: 2 },
      columnStyles: { 0: { halign: 'left' }, 1: { halign: 'right' } },
    });
    finalY = doc.lastAutoTable.finalY;
  
    // Grand Total with "Rs"
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Grand Total', doc.internal.pageSize.width - 240, finalY + 20);
    doc.text(`Rs ${formatINR(t.grand)}`, doc.internal.pageSize.width - 40, finalY + 20, { align: 'right' });
    doc.setFont('helvetica', 'normal');
  
    const fname = (rec.soldToName || 'invoice').replace(/[^a-z0-9]/gi, '_');
    doc.save(`${fname}_${rec.invoiceNumber || ''}.pdf`);
  };
  

  /* ---------- JSX ---------- */
  return (
    <div className={dark ? 'dark' : ''}>
      <div
        className={`min-h-screen transition-colors ${
          dark
            ? 'bg-neutral-900 text-gray-100'
            : 'bg-gradient-to-br from-indigo-50 via-sky-50 to-rose-100'
        }`}
      >
        {/* Header */}
        <header className="bg-white dark:bg-gray-800 shadow border-b dark:border-gray-700">
          <div className="p-4 flex justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="text-indigo-600" />
              <h1 className="font-bold text-xl">CFT Calculator Pro</h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setDark((p) => !p)}
                className="p-2 rounded bg-gray-100 dark:bg-gray-700"
              >
                {dark ? <Sun size={18} className="text-yellow-400" /> : <Moon size={16} />}
              </button>
              <button
                onClick={() => {
                  setDraft(blankRecord());
                  setTab('new');
                }}
                className="px-3 py-2 rounded bg-indigo-600 text-white flex items-center gap-1"
              >
                <Plus size={16} /> New
              </button>
            </div>
          </div>
          <nav className="flex border-t dark:border-gray-700">
            {['new', 'records'].map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-6 py-2 ${
                  tab === t
                    ? 'border-b-2 border-indigo-600 text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20'
                    : 'text-gray-600 dark:text-gray-300'
                }`}
              >
                {t === 'new' ? 'New Calculation' : 'Saved Records'}
              </button>
            ))}
          </nav>
        </header>

        {/* Body */}
        <main className="p-4">
          {tab === 'new' &&
            (!draft ? (
              <div className="text-center py-24 opacity-70">
                <Calculator className="mx-auto mb-4" size={56} />
                <p>Click “New” to start a calculation</p>
              </div>
            ) : (
              <>
                {/* Invoice number */}
                <div className="bg-white dark:bg-gray-800 p-4 rounded border dark:border-gray-700 mb-4 flex items-center gap-4">
                  <label className="font-semibold">Invoice #:</label>
                  <input
                    value={draft.invoiceNumber}
                    onChange={(e) => setDraft((d) => ({ ...d, invoiceNumber: e.target.value }))}
                    className="p-2 border rounded dark:bg-gray-900"
                  />
                </div>

                {/* Sold To / Sold By (names only) */}
                <div className="grid md:grid-cols-2 gap-4">
                  {['To', 'By'].map((side) => (
                    <div
                      key={side}
                      className="bg-white dark:bg-gray-800 p-4 rounded border dark:border-gray-700"
                    >
                      <h3 className="font-semibold mb-2">Sold {side}</h3>
                      <input
                        placeholder="Name"
                        value={draft[`sold${side}Name`]}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            [`sold${side}Name`]: e.target.value,
                          }))
                        }
                        className="w-full p-2 border rounded dark:bg-gray-900"
                      />
                    </div>
                  ))}
                </div>

                {/* GST Selector */}
                <div className="mt-4 bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded border dark:border-yellow-700 w-fit">
                  <label className="mr-2 font-medium">GST:</label>
                  <select
                    value={gst}
                    onChange={(e) => setGst(+e.target.value)}
                    className="p-1 rounded border dark:bg-gray-800"
                  >
                    {gstOptions.map((g) => (
                      <option key={g.value} value={g.value}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Table */}
                <div className="mt-4 bg-white dark:bg-gray-800 rounded border dark:border-gray-700">
                  <div className="overflow-auto">
                    <table className="min-w-full text-xs">
                      <thead className="bg-gray-50 dark:bg-gray-700">
                        <tr>
                          {[
                            '#',
                            'Item',
                            'L',
                            'W',
                            'H',
                            'CFT',
                            'Qty',
                            'Rate (\u20B9/CFT)',
                            'Tot CFT',
                            'Amt (\u20B9)',
                            '',
                          ].map((h, idx) => (
                            <th
                              key={idx}
                              className={`p-2 ${idx >= 5 && idx <= 9 ? 'text-right' : 'text-left'}`}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {(draft.dimensions || []).map((d, i) => (
                          <Row
                            key={d.id}
                            dimension={d}
                            i={i}
                            isEdit
                            onChange={changeDim}
                            onRemove={rmRow}
                            onDup={dupRow}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="p-2">
                    <button
                      onClick={addRow}
                      className="px-3 py-2 text-indigo-600 hover:underline flex items-center gap-1"
                    >
                      <Plus size={14} /> <span>Row</span>
                    </button>
                  </div>
                </div>

                {/* Misc */}
                <div className="mt-4 bg-rose-50 dark:bg-rose-900/20 p-4 rounded border dark:border-rose-700 w-full max-w-xl">
                  <div className="flex justify-between items-center mb-2">
                    <label className="font-medium">Miscellaneous Expenses</label>
                    <div className="flex gap-2">
                      <button
                        onClick={addMisc}
                        className="px-3 py-1 bg-indigo-600 text-white rounded flex items-center gap-1"
                      >
                        <Plus size={12} /> Add Expense
                      </button>
                      <span className="text-xs opacity-70">Types: {miscTypes.join(', ')}</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {(draft.miscExpenses || []).map((m, idx) => (
                      <div key={m.id} className="flex gap-2 items-center">
                        <select
                          value={m.type}
                          onChange={(e) => changeMisc(idx, 'type', e.target.value)}
                          className="p-1 rounded border dark:bg-gray-900"
                        >
                          {miscTypes.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        <input
                          placeholder="Amount"
                          value={m.amount}
                          onChange={(e) => changeMisc(idx, 'amount', e.target.value)}
                          className="p-1 border rounded w-32 dark:bg-gray-900"
                        />
                        <button onClick={() => rmMisc(idx)} className="p-1 text-red-600">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                    {(draft.miscExpenses || []).length === 0 && (
                      <div className="text-xs opacity-70">No miscellaneous expenses added</div>
                    )}
                  </div>
                </div>

                {/* Summary */}
                <div className="mt-6 bg-gray-50 dark:bg-gray-700 p-4 rounded max-w-md">
                  {(() => {
                    const t = totals({ ...draft, gst });
                    return (
                      <div className="space-y-1 text-sm">
                        <div>Total CFT = {t.totalCFT.toFixed(4)}</div>
                        <div>Subtotal = {rupee(t.subtotal)}</div>
                        <div>Misc = {rupee(t.misc)}</div>
                        <div>GST ({gst}%) = {rupee(t.gstAmt)}</div>
                        <div className="font-semibold">Grand Total = {rupee(t.grand)}</div>
                      </div>
                    );
                  })()}
                </div>

                {/* Buttons */}
                <div className="mt-4 flex gap-3">
                  <button
                    onClick={saveDraft}
                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => setDraft(null)}
                    className="px-4 py-2 bg-gray-500 text-white rounded"
                  >
                    <X size={16} />
                  </button>
                </div>
              </>
            ))}

          {tab === 'records' && (
            <>
              {/* Search */}
              <div className="mb-4 max-w-sm relative">
                <Search
                  size={18}
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search..."
                  className="w-full pl-8 pr-3 py-2 border rounded dark:bg-gray-900"
                />
              </div>

              {/* List */}
              {records
                .filter((r) => {
                  const q = query.trim().toLowerCase();
                  const name = (r.displayName || '').toLowerCase();
                  const dateStr = String(r.date || '').toLowerCase();
                  const inv = (r.invoiceNumber || '').toLowerCase();
                  return name.includes(q) || dateStr.includes(q) || inv.includes(q);
                })
                .map((r) => {
                  const t = totals(r);
                  return (
                    <div
                      key={r.id}
                      className="bg-white dark:bg-gray-800 mb-3 p-4 rounded border dark:border-gray-700"
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <h3 className="font-semibold">{r.displayName}</h3>
                          <p className="text-xs text-gray-500">
                            {r.invoiceNumber} • Date: {r.date} • Total: {rupee(t.grand)}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setView(r)}
                            className="p-1 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            onClick={() => editRecord(r.id)}
                            className="p-1 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                          >
                            <Edit3 size={16} />
                          </button>
                          <button
                            onClick={() => pdf(r)}
                            className="p-1 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
                          >
                            <Download size={16} />
                          </button>
                          <button
                            onClick={() => sendEmail(r)}
                            className="p-1 text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20"
                          >
                            <Mail size={16} />
                          </button>
                          <button
                            onClick={() => deleteRecord(r.id)}
                            className="p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              {records.length === 0 && (
                <p className="text-center opacity-70 py-24">No records yet</p>
              )}
            </>
          )}

          {/* View Modal */}
          {view && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-gray-800 rounded shadow-lg max-w-5xl w-full max-h-[90vh] overflow-auto p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h2 className="text-lg font-semibold">{view.displayName}</h2>
                    <p className="text-sm text-gray-500">{view.invoiceNumber}</p>
                  </div>
                  <button onClick={() => setView(null)} className="p-1">
                    <X />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                  <div>
                    <strong>Sold To:</strong>
                    <br />
                    {view.soldToName}
                  </div>
                  <div>
                    <strong>Sold By:</strong>
                    <br />
                    {view.soldByName}
                  </div>
                  <div>Date: {view.date}</div>
                  <div>GST: {view.gst}%</div>
                </div>
                <table className="w-full text-xs border dark:border-gray-700 mb-4">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      {[
                        '#',
                        'Item',
                        'L',
                        'W',
                        'H',
                        'CFT',
                        'Qty',
                        'Rate (\u20B9/CFT)',
                        'Tot CFT',
                        'Amt (\u20B9)',
                      ].map((h, idx) => (
                        <th
                          key={idx}
                          className={`p-2 ${idx >= 5 && idx <= 9 ? 'text-right' : 'text-left'}`}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(view.dimensions || [])
                      .filter((d) => d.length && d.width && d.height)
                      .map((d, i) => (
                        <Row key={d.id} dimension={d} i={i} isEdit={false} />
                      ))}
                  </tbody>
                </table>
                {(() => {
                  const t = totals(view);
                  return (
                    <div className="space-y-1 text-sm text-right">
                      <div>Subtotal: {rupee(t.subtotal)}</div>
                      <div>Misc: {rupee(t.misc)}</div>
                      <div>GST ({view.gst}%): {rupee(t.gstAmt)}</div>
                      <div className="font-semibold">Grand Total: {rupee(t.grand)}</div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
