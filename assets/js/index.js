const SHIFT_KEY='shift-board-v1';
const LEAVE_KEY='hr-leave-v1';
const BLAST_CACHE_KEY='hr-blast-summary-cache-v1';
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
function leaveDate(value){if(!value)return '—';const date=new Date(`${value}T12:00:00`);return Number.isNaN(date.getTime())?value:new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric'}).format(date)}
function today(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}}
let selectedDate=today();
const overtimeOverrides={};
let blastSummaryRequest=0,blastSummaryDateRequested=null,blastSummaryDisplayedDate=null,financeDataPromise=null,financeRequest=0,stockSummaryRequest=0;
const accountingRoles=['admin','hr','accountant','director'];
function financeMoney(value){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:2}).format(Number(value)||0)}
async function loadFinanceData(){
 if(!financeDataPromise)financeDataPromise=Promise.all([
  window.HRDB.client.from('accounting_accounts').select('id,account_type,opening_balance,opening_balance_date,is_active'),
  window.HRDB.client.from('accounting_transactions').select('transaction_type,transaction_date,amount,payment_status,source_account_id,destination_account_id'),
  window.HRDB.client.from('payroll_records').select('net_salary,payment_status,paid_at,payment_account_id')
 ]).then(results=>{const failed=results.find(result=>result.error);if(failed)throw failed.error;return{accounts:results[0].data||[],transactions:results[1].data||[],payroll:results[2].data||[]}}).catch(error=>{financeDataPromise=null;throw error});
 return financeDataPromise;
}
function calculateDashboardFinance(data,date){
 const transaction=data.transactions,accountBalances=data.accounts.map(account=>{
  const openingDate=account.opening_balance_date||'0000-01-01';let balance=date>=openingDate?Number(account.opening_balance)||0:0;
  for(const item of transaction){if(item.transaction_date>date||item.transaction_date<openingDate)continue;if(item.transaction_type==='income'&&item.payment_status==='received'&&item.destination_account_id===account.id)balance+=Number(item.amount)||0;if(item.transaction_type==='expense'&&item.payment_status==='paid'&&item.source_account_id===account.id)balance-=Number(item.amount)||0;if(item.transaction_type==='transfer'&&item.payment_status==='completed'){if(item.source_account_id===account.id)balance-=Number(item.amount)||0;if(item.destination_account_id===account.id)balance+=Number(item.amount)||0}}
  for(const item of data.payroll)if(item.payment_status==='paid'&&item.paid_at&&item.paid_at<=date&&item.paid_at>=openingDate&&item.payment_account_id===account.id)balance-=Number(item.net_salary)||0;
  return{type:account.account_type,balance};
 });
 const income=transaction.filter(item=>item.transaction_type==='income'&&item.payment_status==='received'&&item.transaction_date===date).reduce((sum,item)=>sum+Number(item.amount),0);
 const expenses=transaction.filter(item=>item.transaction_type==='expense'&&item.payment_status==='paid'&&item.transaction_date===date).reduce((sum,item)=>sum+Number(item.amount),0)+data.payroll.filter(item=>item.payment_status==='paid'&&item.paid_at===date).reduce((sum,item)=>sum+Number(item.net_salary),0);
 const pendingPayments=transaction.filter(item=>item.transaction_type==='expense'&&item.payment_status==='pending').reduce((sum,item)=>sum+Number(item.amount),0),pendingSalaries=data.payroll.filter(item=>item.payment_status==='pending').reduce((sum,item)=>sum+Number(item.net_salary),0);
 return{income,expenses,cash:accountBalances.filter(item=>item.type==='cash').reduce((sum,item)=>sum+item.balance,0),bank:accountBalances.filter(item=>item.type==='bank').reduce((sum,item)=>sum+item.balance,0),pendingPayments,pendingSalaries};
}
function renderFinanceCharts(totals,date){
 const cash=Math.max(0,totals.cash),bank=Math.max(0,totals.bank),balanceTotal=cash+bank,cashDegrees=balanceTotal?cash/balanceTotal*360:0;
 const pie=$('financeBalancePie');
 pie.style.background=balanceTotal?`conic-gradient(#25734d 0deg ${cashDegrees}deg,#d6a344 ${cashDegrees}deg 360deg)`:'conic-gradient(#e8eeea 0deg 360deg)';
 pie.setAttribute('aria-label',`Cash and bank balance composition as of ${date}. Cash ${financeMoney(totals.cash)}; bank ${financeMoney(totals.bank)}.`);
 $('financeBalanceLegend').innerHTML=`<li><i style="--swatch:#25734d"></i><span>Cash<strong>${financeMoney(totals.cash)}</strong></span></li><li><i style="--swatch:#d6a344"></i><span>Bank<strong>${financeMoney(totals.bank)}</strong></span></li>`;
 $('financeChartDate').textContent=leaveDate(date);
 const columns=[
  {label:'Income received',value:totals.income,color:'#25734d'},
  {label:'Expenses paid',value:totals.expenses,color:'#c45b4c'},
  {label:'Pending payments',value:totals.pendingPayments,color:'#d6a344'},
  {label:'Pending salaries',value:totals.pendingSalaries,color:'#6776a8'},
 ];
 const max=Math.max(0,...columns.map(item=>item.value));
 $('financeFlowColumns').setAttribute('aria-label',`Financial amounts for ${date}: ${columns.map(item=>`${item.label} ${financeMoney(item.value)}`).join('; ')}.`);
 $('financeFlowColumns').innerHTML=columns.map(item=>{
  const height=max?Math.max(0,item.value)/max*100:0;
  return `<div class="finance-column"><span class="finance-column-value">${financeMoney(item.value)}</span><div class="finance-column-track"><i class="finance-column-fill" style="--bar-height:${height}%;--bar-color:${item.color}"></i></div><span class="finance-column-label">${item.label}</span></div>`;
 }).join('');
}
async function renderFinancialOverview(date){
 const section=$('financialOverviewSection'),canSee=accountingRoles.includes(window.HRDB.role)&&window.HRDB.hasPageAccess('accounting');section.hidden=!canSee;if(!canSee)return;
 const request=++financeRequest;$('financialOverviewDate').textContent=`Income, expenses, and balances for ${leaveDate(date)}.`;
 try{const data=await loadFinanceData();if(request!==financeRequest)return;const totals=calculateDashboardFinance(data,date);$('financeIncome').textContent=financeMoney(totals.income);$('financeExpenses').textContent=financeMoney(totals.expenses);$('financeCash').textContent=financeMoney(totals.cash);$('financeBank').textContent=financeMoney(totals.bank);$('financePendingPayments').textContent=financeMoney(totals.pendingPayments);$('financePendingSalaries').textContent=financeMoney(totals.pendingSalaries);$('financeIncomeDate').textContent=date;$('financeExpensesDate').textContent=date;renderFinanceCharts(totals,date)}
 catch(error){if(request!==financeRequest)return;console.error('Financial overview could not load:',error);['financeIncome','financeExpenses','financeCash','financeBank','financePendingPayments','financePendingSalaries'].forEach(id=>$(id).textContent='—');$('financialOverviewDate').textContent='Financial data is unavailable. Check Accounting setup and access.'}
}
async function renderBlastSummary(date,force=false){
 if(!force&&blastSummaryDateRequested===date)return;
 const request=++blastSummaryRequest;
 blastSummaryDateRequested=date;
 $('blastSummaryDate').textContent=`Blast counts for ${leaveDate(date)}.`;
 if(blastSummaryDisplayedDate!==date)['blastFirst','blastSecond','blastNight','blastTotal'].forEach(id=>$(id).textContent='…');
 const {data,error}=await window.HRDB.client.rpc('get_mining_blast_summary',{p_report_date:date});
 if(request!==blastSummaryRequest)return;
 let totals={first:0,second:0,night:0};
 if(error){console.error(error);let cached=null;try{cached=JSON.parse(localStorage.getItem(BLAST_CACHE_KEY))}catch{}if(!cached||cached.date!==date){['blastFirst','blastSecond','blastNight','blastTotal'].forEach(id=>$(id).textContent='—');$('blastSummaryDate').textContent='Could not load blast totals. Connect to the network to refresh this summary.';return}totals=cached.totals;$('blastSummaryDate').textContent=`Offline · last updated ${new Date(cached.updatedAt).toLocaleString('en-IN')}.`}
 else{(data||[]).forEach(row=>{if(Object.hasOwn(totals,row.shift))totals[row.shift]=Number(row.blast_count)||0});localStorage.setItem(BLAST_CACHE_KEY,JSON.stringify({date,totals,updatedAt:new Date().toISOString()}))}
 $('blastFirst').textContent=totals.first;$('blastSecond').textContent=totals.second;$('blastNight').textContent=totals.night;$('blastTotal').textContent=totals.first+totals.second+totals.night;blastSummaryDisplayedDate=date;
}
function render(){
 const date=selectedDate;
 $('dashboardDate').value=date;
 const dateLabel=new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date(date+'T12:00:00'));
 $('overviewLabel').textContent=date===today()?"Today's overview":dateLabel;
 $('shiftSectionTitle').textContent=date===today()?"Today's shift distribution":`${dateLabel} shift distribution`;
 const shift=read(SHIFT_KEY,{members:[],schedule:{}});
 const members=shift.members||[];
 const assignments=(shift.schedule||{})[date]||{};
 const counts={first:0,second:0,night:0,rest:0};
 members.forEach(m=>counts[assignments[m.id]||'rest']++);
 const total=members.length,duty=counts.first+counts.second+counts.night;
 $('totalCount').textContent=total;$('dutyCount').textContent=duty;$('restCount').textContent=counts.rest;
 $('firstCount').textContent=counts.first;$('secondCount').textContent=counts.second;$('nightCount').textContent=counts.night;$('restShiftCount').textContent=counts.rest;
 [['first',counts.first],['second',counts.second],['night',counts.night],['rest',counts.rest]].forEach(([key,n])=>$(key+'Bar').style.width=(total?Math.round(n/total*100):0)+'%');
 renderDashboardStockSummary(date);
 renderLeaveRequests();
 renderOvertimeRequests(shift,date,assignments);
 renderBlastSummary(date);
 renderFinancialOverview(date);
 $('miningReportPageLink').hidden=!window.HRDB.hasPageAccess('mining_report');
 $('leavePageLink').hidden=!window.HRDB.hasPageAccess('leave');
 $('shiftBoardPageLink').hidden=!window.HRDB.hasPageAccess('shift_board');
}
function renderLeaveRequests(){
 const records=read(LEAVE_KEY,[]);
 const requests=Array.isArray(records)?records:[];
 const counts={Pending:0,Approved:0,Rejected:0,Cancelled:0};
 requests.forEach(request=>{const status=request.status||'Pending';if(Object.hasOwn(counts,status))counts[status]++});
 $('leaveSummary').textContent=`${counts.Pending} pending · ${counts.Approved} approved · ${counts.Rejected} rejected`;
 const latest=[...requests].sort((a,b)=>String(b.createdAt||b.start||'').localeCompare(String(a.createdAt||a.start||''))).slice(0,8);
 if(!latest.length){$('dashboardLeaveRequests').innerHTML='<div class="leave-empty">No leave requests have been submitted yet.</div>';return}
 $('dashboardLeaveRequests').innerHTML=`<table class="leave-table"><thead><tr><th>Employee</th><th>Leave type</th><th>Leave dates</th><th>Request status</th></tr></thead><tbody>${latest.map(request=>{
  const status=request.status||'Pending';const tone=String(status).toLowerCase();
  const dates=request.start===request.end?leaveDate(request.start):`${leaveDate(request.start)} – ${leaveDate(request.end)}`;
  return `<tr><td><strong>${esc(request.employee||'Employee')}</strong>${request.employeeCode?`<span class="leave-sub">${esc(request.employeeCode)}</span>`:''}</td><td>${esc(request.type||'—')}</td><td>${esc(dates)}</td><td><span class="leave-badge ${esc(tone)}">${esc(status)}</span></td></tr>`;
 }).join('')}</tbody></table>`;
}
function renderOvertimeRequests(shift,date,assignments){
 const members=new Map((shift.members||[]).map(member=>[member.id,member]));
 const overtime={...((shift.overtime||{})[date]||{}),...(overtimeOverrides[date]||{})};
 const requests=Object.entries(overtime).filter(([,entry])=>Number(entry?.hours)>0).map(([employeeId,entry])=>({employeeId,entry,member:members.get(employeeId)||{}}));
 const counts={Pending:0,Approved:0,Rejected:0};
 requests.forEach(request=>{const status=request.entry.approvalStatus||'Pending';if(Object.hasOwn(counts,status))counts[status]++});
 $('overtimeSummary').textContent=`${counts.Pending} pending · ${counts.Approved} approved · ${counts.Rejected} rejected · ${date}`;
 if(!requests.length){$('dashboardOvertimeRequests').innerHTML='<div class="leave-empty">No overtime requests for this date.</div>';return}
 const canApprove=window.HRDB.canApprove;
 $('dashboardOvertimeRequests').innerHTML=`<table class="leave-table"><thead><tr><th>Employee</th><th>Shift</th><th>OT hours</th><th>Reason</th><th>Request status</th></tr></thead><tbody>${requests.map(({employeeId,entry,member})=>{
  const status=entry.approvalStatus||'Pending',tone=status.toLowerCase();
  const name=member.name||member.employeeNameAadhaar||member.employeeCode||'Employee';
  const code=member.employeeCode||member.empCode||'';
  const shiftName=({first:'1st shift',second:'2nd shift',night:'Night shift',rest:'Rest'})[assignments[employeeId]||'rest'];
  const statusControl=canApprove
   ? `<select class="overtime-status-select ${esc(tone)}" data-overtime-status="${esc(employeeId)}" data-work-date="${esc(date)}" aria-label="Overtime request status for ${esc(name)}">${['Pending','Approved','Rejected'].map(option=>`<option ${status===option?'selected':''}>${option}</option>`).join('')}</select>${entry.approvedAt?`<small class="overtime-meta">Reviewed ${esc(new Date(entry.approvedAt).toLocaleString('en-IN'))}</small>`:''}`
   : `<span class="overtime-status ${esc(tone)}">${esc(status)}</span>${entry.approvedAt?`<small class="overtime-meta">Reviewed ${esc(new Date(entry.approvedAt).toLocaleString('en-IN'))}</small>`:''}`;
  return `<tr><td><strong>${esc(name)}</strong>${code?`<span class="leave-sub">${esc(code)}</span>`:''}</td><td>${esc(shiftName)}</td><td>${Number(entry.hours)} h</td><td>${esc(entry.reason||'—')}</td><td>${statusControl}</td></tr>`;
 }).join('')}</tbody></table>`;
 $('dashboardOvertimeRequests').querySelectorAll('[data-overtime-status]').forEach(select=>select.addEventListener('change',async()=>{
  const status=select.value,employeeId=select.dataset.overtimeStatus,workDate=select.dataset.workDate;
  const approver=status==='Pending'?null:window.HRDB.user.id;
  const approvedAt=status==='Pending'?null:new Date().toISOString();
  const payload={approval_status:status,approved_by:approver,approved_at:approvedAt,updated_at:new Date().toISOString()};
  select.disabled=true;
  if(!navigator.onLine){window.HRDB.queueDatabaseWrite({table:'overtime_entries',action:'update',match:{employee_id:employeeId,work_date:workDate},payload});overtimeOverrides[workDate]||={};overtimeOverrides[workDate][employeeId]={approvalStatus:status,approvedBy:approver||'',approvedAt:approvedAt||''};window.HRDB.status('Overtime approval saved on this device and is waiting to sync.');render();return}
  const {error}=await window.HRDB.client.from('overtime_entries').update(payload).eq('employee_id',employeeId).eq('work_date',workDate).select('id').single();
  if(error){if(/failed to fetch|networkerror|network request failed|fetch failed|load failed/i.test(String(error.message||error))){window.HRDB.queueDatabaseWrite({table:'overtime_entries',action:'update',match:{employee_id:employeeId,work_date:workDate},payload});overtimeOverrides[workDate]||={};overtimeOverrides[workDate][employeeId]={approvalStatus:status,approvedBy:approver||'',approvedAt:approvedAt||''};window.HRDB.status('Connection lost. Overtime approval is saved on this device and will sync.')}else window.HRDB.status(`Could not update overtime request: ${error.message}`,true);render();return}
  overtimeOverrides[workDate]||={};
  overtimeOverrides[workDate][employeeId]={approvalStatus:status,approvedBy:approver||'',approvedAt:approvedAt||''};
  window.HRDB.status(`Overtime request ${status.toLowerCase()}.`);
  render();
 }));
}
async function renderDashboardStockSummary(date){
 const request=++stockSummaryRequest;
 const canViewStock=window.HRDB.hasPageAccess('stock_returns');
 $('lowStockSection').hidden=!canViewStock;
 $('stockManagementLink').hidden=!canViewStock;
 $('ppeCount').textContent='…';$('ppePeople').textContent='Loading employees';
 if(canViewStock)$('lowStockSummary').textContent='Loading stock levels…';
 try{
  const {data,error}=await window.HRDB.client.rpc('get_dashboard_stock_summary',{p_issue_date:date});
  if(error)throw error;if(request!==stockSummaryRequest)return;
  $('ppeCount').textContent=Number(data?.issue_count)||0;
  $('ppePeople').textContent=`${Number(data?.employee_count)||0} employees`;
  if(!canViewStock)return;
  const alerts=Array.isArray(data?.low_stock)?data.low_stock:[],configuredCount=Number(data?.configured_count)||0;
  const critical=alerts.filter(item=>Number(item.available)<0).length;
  $('lowStockSummary').textContent=alerts.length?`${alerts.length} item${alerts.length===1?'':'s'} need restocking · ${critical} stock shortfall${critical===1?'':'s'}`:configuredCount?'All items are above their minimum stock levels.':'Set minimum levels in Stock & Returns to enable low stock alerts.';
  if(!alerts.length){$('dashboardLowStock').innerHTML=`<div class="leave-empty">${configuredCount?'No items are at or below their minimum stock level.':'Set a minimum stock level for each item on the Stock & Returns page to activate alerts.'}</div>`;return}
  $('dashboardLowStock').innerHTML=`<table class="leave-table"><thead><tr><th>Category</th><th>Item</th><th>Available</th><th>Minimum level</th><th>Alert</th></tr></thead><tbody>${alerts.map(item=>{
   const shortfall=Number(item.available)<0;
   return `<tr><td>${esc(item.category||'Other')}</td><td><strong>${esc(item.item)}</strong></td><td>${Number(item.available)||0}</td><td>${Number(item.minimum)||0}</td><td><span class="stock-alert-badge ${shortfall?'critical':'low'}">${shortfall?'Stock shortfall':'Low stock'}</span></td></tr>`;
  }).join('')}</tbody></table>`;
 }catch(error){
  if(request!==stockSummaryRequest)return;console.error('Dashboard stock summary could not load:',error);
  $('ppeCount').textContent='—';$('ppePeople').textContent='Unavailable';
  if(canViewStock){$('lowStockSummary').textContent='Could not load the stock summary. Check your connection and dashboard setup.';$('dashboardLowStock').innerHTML='<div class="leave-empty">Stock summary unavailable.</div>'}
 }
}
function moveDate(amount){
 const d=new Date(selectedDate+'T12:00:00');d.setDate(d.getDate()+amount);
 selectedDate=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 render();
}
$('dashboardDate').addEventListener('change',e=>{selectedDate=e.target.value||today();render()});
$('prevDate').addEventListener('click',()=>moveDate(-1));
$('nextDate').addEventListener('click',()=>moveDate(1));
render();window.addEventListener('storage',event=>{render();if(event.key==='hr-mining-reports-cache-v1')renderBlastSummary(selectedDate,true)});window.addEventListener('online',()=>renderBlastSummary(selectedDate,true));window.addEventListener('focus',()=>renderBlastSummary(selectedDate,true));
