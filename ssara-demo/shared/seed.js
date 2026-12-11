/* sample data for a new workspace (only when it is completely empty) */
window.SSARA_SEED = function () {
  const d = n => { const x = new Date(); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10) + ' 00:00:00.000Z'; };
  const sites = ['Guji', 'Yirgacheffe', 'Sidama', 'Limu'];
  const farmers = ['Abebe Kebede', 'Tadesse Alemu', 'Meseret Bekele', 'Kedir Hussen', 'Almaz Tesfaye', 'Getachew Mulu'];
  const out = { fin_site: [], fin_purchase: [], fin_expenses: [], fin_vertical: [], fin_megazezn: [], arr_exam: [], inv_arrivals: [], inv_requests: [], inv_clients: [], fac_processing: [], inv_order_log: [] };
  sites.forEach((s, i) => out.fin_site.push({ date: d(28 - i), site: s, bank: 'CBE', gebi: 2500000 + i * 500000, transfer_amount: 0, link: '', link_receiver: '', ref: '' }));
  for (let i = 0; i < 14; i++) {
    const kg = 800 + (i * 137) % 1500, price = 120 + (i * 7) % 60, total = kg * price, adv = i % 3 ? Math.round(total * 0.6) : total;
    out.fin_purchase.push({ date: d(25 - i), site: sites[i % 4], receiver: farmers[i % 6], kg, price, total_price: total, advanced: adv, leftover: total - adv, coffee_type: i % 3 ? 'Natural' : 'Washed' });
  }
  ['Transport', 'Labour', 'Fuel', 'Bags', 'Food', 'Guard'].forEach((t, i) => out.fin_expenses.push({ date: d(20 - i * 2), site: sites[i % 4], receiver: farmers[(i + 2) % 6], type: t, advanced: 15000 + i * 4000, operational_cost: 12000 + i * 3500 }));
  for (let i = 0; i < 10; i++) {
    const lot = String(2101 + i), type = i % 3 ? 'Natural' : 'Washed', bags = 60 + i * 7, kg = bags * (type === 'Natural' ? 85 : 60);
    const base = { voucher: 'VN-' + (500 + i), site: sites[i % 4], coffee_type: type, grade: ['Grade 1', 'Grade 2', 'Grade 3', 'Q1'][i % 4], lot, bags, additional_bags: 0, kg_source: kg + 40, kg_arrival: kg, driver: ['Dawit', 'Solomon', 'Yonas'][i % 3], plate: '3-' + (41200 + i * 17), car_type: 'Isuzu', payment: 0 };
    out.arr_exam.push(Object.assign({}, base, { date_loaded: d(18 - i).slice(0, 10), date_arrived: d(17 - i).slice(0, 10), cup_result: 82 + (i % 5), plomp: 'OK', moisture: 10.5 + (i % 4) * 0.4, smell: 'Normal', foreign_matter: 'None', status: i < 8 ? 'Approved' : 'Pending', deny_reason: '' }));
    if (i < 8) out.inv_arrivals.push(Object.assign({}, base, { date_loaded: d(18 - i), date_arrived: d(17 - i), cup_result: 82 + (i % 5), plomp: 'OK', moisture: 10.5 + (i % 4) * 0.4, smell: 'Normal', foreign_matter: 'None', order_number: '', source: 'Site' }));
  }
  out.inv_requests.push({ order_number: 'ORD-1001', buyer: 'Nordic Roasters', certificate: 0, destination: 'Oslo', lot: '2102', coffee_type: 'Natural', grade: 'Grade 2', req_weight: 5950, req_bags: 70, order_weight: 5950, container_no: '', bag_kg: 85 });
  out.inv_requests.push({ order_number: 'ORD-1002', buyer: 'Kyoto Coffee', certificate: 0, destination: 'Osaka', lot: '2101', coffee_type: 'Washed', grade: 'Grade 1', req_weight: 3600, req_bags: 60, order_weight: 3600, container_no: '', bag_kg: 60 });
  out.inv_clients.push({ company: 'Abyssinia Traders', coffee_type: 'Natural', lot: 'C-301', kg: 4250, bags: 50, date_loaded: d(9), date_arrived: d(8), grade: 'Grade 3', cup_result: 81, plomp: 'OK', moisture: 11, smell: 'Normal', foreign_matter: 'None' });
  out.fin_megazezn.push({ entry_date: d(6), warehouse_holder: 'Main warehouse', grade: 'Grade 2', kg_result: 12400, type: 'Natural' });
  out.fin_vertical.push({ date: d(5), site: 'Guji', voucher: 'VN-509', broker: 'Hailu Broker', kg: 5100, price: 145, total_price: 739500, advanced: 400000, leftover: 339500, coffee_type: 'Natural', status: 'Waiting for Arrival', bags: 60 });
  // created = the record's own date, so charts and "latest" look natural
  Object.values(out).forEach(list => list.forEach(r => { const dt = r.date || r.date_arrived || r.entry_date; if (dt) r.created = String(dt).length > 10 ? dt : dt + ' 08:00:00.000Z'; }));
  return out;
};
