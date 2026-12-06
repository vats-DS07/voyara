// End-to-end API tests for VOYARA.
// They call the running API over HTTP exactly like the React app does, using the seeded demo accounts.
//
//   1. npm run dev             (in another terminal)
//   2. npm run test:api
//
// Each check prints PASS, FAIL or BLOCKED. BLOCKED means the check could not run safely with the current data:
//  - the review chain needs a completed booking without a review (only fresh demo data has one);
//  - checks that would change existing reviews or bookings are never run.
// The tests add their own QA records (test users, an archived QA package, its bookings, contact messages).
// They do not delete or modify existing reviews or bookings.
//
// Set API_URL to test another server, e.g. API_URL=https://my-api.onrender.com/api
globalThis.__B = process.env.API_URL || 'http://localhost:5000/api'
globalThis.__R = []
globalThis.__S = {}
globalThis.__ok = (n, c, d = '') => {
  globalThis.__R.push({ n, pass: !!c, d: c ? '' : (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 300) })
  console.log(`${c ? 'PASS   ' : 'FAIL   '}  ${n}`)
  return !!c
}
globalThis.__blocked = (n, why) => {
  globalThis.__R.push({ n, pass: null, d: why })
  console.log(`BLOCKED  ${n} — ${why}`)
}
globalThis.__api = async (m, p, body, t) => {
  const r = await fetch(__B + p, {
    method: m,
    headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  let j = null
  try { j = await r.json() } catch { /* empty body */ }
  return { s: r.status, b: j }
}
globalThis.__login = async (e, p = 'Voyara@123') => (await __api('POST', '/auth/login', { email: e, password: p })).b?.token

async function part1() {
  const ok=__ok, api=__api, S=__S;
  let r=await api('GET','/health'); ok('health ok', r.s===200&&r.b.status==='ok', r);
  r=await api('GET','/destinations?limit=50'); ok('public destinations list (14 active)', r.s===200&&r.b.total===14&&Array.isArray(r.b.data), r.b&&r.b.total);
  const d0=r.b.data.find(d=>d.slug==='kyoto'); ok('destination has computed startingPrice/packageCount/rating', d0&&typeof d0.packageCount==='number'&&'rating' in d0, d0);
  r=await api('GET','/destinations?category=beaches&sort=price-asc'); ok('destination filter+sort', r.s===200&&r.b.data.every(d=>d.categories.includes('beaches')), r.b);
  r=await api('GET','/destinations/suggest?q=kyo'); ok('suggest', r.s===200&&r.b.data[0]?.slug==='kyoto', r.b);
  r=await api('GET','/destinations/kyoto'); ok('destination detail', r.s===200&&r.b.data.slug==='kyoto', r);
  r=await api('GET','/destinations/no-such-place'); ok('unknown destination 404', r.s===404, r);
  r=await api('GET','/packages?limit=50'); ok('public packages = 10 published only', r.s===200&&r.b.total===10&&r.b.data.every(p=>p.status==='published'), r.b&&r.b.total);
  const p=r.b.data.find(x=>x.slug==='santorini-caldera-escape'); S.k01=p;
  ok('package shape: partner{name,verified}, destination{slug,name}, departures[].id/seatsLeft, rating', p&&p.partner.name&&typeof p.partner.verified==='boolean'&&p.destination.slug==='santorini'&&p.destinationSlug==='santorini'&&p.departures.every(d=>typeof d.id==='string'&&typeof d.seatsLeft==='number')&&p.rating>0&&p.reviewCount===2, p);
  ok('departure dates are YYYY-MM-DD', p&&p.departures.every(d=>/^\d{4}-\d{2}-\d{2}$/.test(d.startDate)), p&&p.departures);
  r=await api('GET','/packages?destination=kyoto'); ok('package filter by destination slug', r.s===200&&r.b.data.length>0&&r.b.data.every(x=>x.destinationSlug==='kyoto'), r.b);
  r=await api('GET','/packages?duration=long&maxPrice=200000&sort=price-desc'); ok('package duration/maxPrice filters', r.s===200&&r.b.data.every(x=>x.durationDays>=7&&x.pricePerPerson<200000), r.b);
  r=await api('GET','/packages/'+p.slug); ok('package detail by slug', r.s===200&&r.b.data._id===p._id, r);
  r=await api('GET','/packages/venice-lagoon-weekend'); ok('pending_review package hidden from public (404)', r.s===404, r);
  r=await api('GET','/packages/'+p._id+'/reviews'); ok('package reviews approved, with authorName', r.s===200&&r.b.total===2&&r.b.data.every(x=>x.authorName&&x.status==='approved'), r.b);
  r=await api('GET','/settings/public'); ok('public settings', r.s===200&&r.b.data.allowPartnerSignups===true, r);
  // --- auth
  const stamp=Date.now().toString(36); S.stamp=stamp;
  r=await api('POST','/auth/register',{name:'QA Traveller',email:`qa.t.${stamp}@example.com`,password:'weak',role:'traveller'}); ok('register weak password → 400 errors.password', r.s===400&&r.b.errors?.password, r);
  r=await api('POST','/auth/register',{name:'QA Admin',email:`qa.a.${stamp}@example.com`,password:'Voyara@123',role:'admin'}); ok('register as admin rejected (400 errors.role)', r.s===400&&r.b.errors?.role, r);
  r=await api('POST','/auth/register',{name:'QA Traveller',email:`QA.T.${stamp}@Example.com`,password:'Qa-pass123',role:'traveller'}); ok('register traveller → 201 token+user, email lowercased, no password', r.s===201&&r.b.token&&r.b.user.email===`qa.t.${stamp}@example.com`&&!('password' in r.b.user), r);
  S.t2=r.b.token; S.t2id=r.b.user?._id;
  r=await api('POST','/auth/register',{name:'Dup',email:`qa.t.${stamp}@example.com`,password:'Qa-pass123',role:'traveller'}); ok('duplicate email → 409', r.s===409, r);
  r=await api('POST','/auth/login',{email:'traveller@voyara.demo',password:'wrong-pass1'}); ok('wrong password → 401 generic message', r.s===401&&/incorrect/.test(r.b.message), r);
  r=await api('POST','/auth/login',{email:'nobody@voyara.demo',password:'wrong-pass1'}); ok('unknown email → same 401', r.s===401&&/incorrect/.test(r.b.message), r);
  r=await api('POST','/auth/login',{email:'ritu@voyara.demo',password:'Voyara@123'}); ok('suspended user login → 403', r.s===403, r);
  S.tt=await __login('traveller@voyara.demo'); S.pt=await __login('partner@voyara.demo'); S.at=await __login('admin@voyara.demo'); S.pt2=await __login('northbound@voyara.demo');
  ok('demo logins (traveller, partner, admin) return JWTs', [S.tt,S.pt,S.at,S.pt2].every(t=>t&&t.split('.').length===3));
  r=await api('GET','/auth/me',undefined,S.tt); ok('GET /auth/me', r.s===200&&r.b.data.email==='traveller@voyara.demo'&&!r.b.data.password, r);
  r=await api('GET','/auth/me',undefined,'garbage.token.here'); ok('invalid token → 401', r.s===401, r);
  r=await api('GET','/auth/me'); ok('no token → 401', r.s===401, r);
  // --- role enforcement
  r=await api('GET','/admin/stats',undefined,S.tt); ok('traveller → admin route 403', r.s===403, r);
  r=await api('GET','/admin/users',undefined,S.pt); ok('partner → admin route 403', r.s===403, r);
  r=await api('GET','/trips',undefined,S.pt); ok('partner → traveller trips 403', r.s===403, r);
  r=await api('GET','/partner/packages',undefined,S.tt); ok('traveller → partner route 403', r.s===403, r);
  r=await api('POST','/destinations',{name:'X'},S.tt); ok('traveller cannot create destination (403)', r.s===403, r);
  r=await api('GET','/nope',undefined); ok('unknown route → 404 JSON', r.s===404&&/Route not found/.test(r.b.message), r);
}

async function part2() {
  const ok=__ok, api=__api, S=__S;
  let r=await api('POST','/trips',{title:'QA',destination:'nowhere',startDate:'2027-05-10',endDate:'2027-05-01',travellers:0,budget:-5},S.tt);
  ok('trip validation → 400 with field keys', r.s===400&&r.b.errors?.title&&r.b.errors?.destination&&r.b.errors?.endDate&&r.b.errors?.travellers&&r.b.errors?.budget, r.b);
  r=await api('POST','/trips',{title:'QA Lisbon trip',destination:'kyoto',startDate:'2027-05-01',endDate:'2027-05-03',travellers:2,budget:'50000',notes:'qa'},S.tt);
  ok('create trip → 201 with destination slug + destinationInfo + days=3', r.s===201&&r.b.data.destination==='kyoto'&&r.b.data.destinationInfo?.name&&r.b.data.days===3&&r.b.data.budget===50000, r.b);
  const tid=r.b.data?._id; S.tid=tid;
  r=await api('GET','/trips',undefined,S.tt); ok('list trips includes new trip (array, sorted by startDate)', r.s===200&&Array.isArray(r.b.data)&&r.b.data.some(t=>t._id===tid)&&r.b.data.every((t,i,a)=>!i||a[i-1].startDate<=t.startDate), r.b);
  r=await api('GET','/trips/'+tid,undefined,S.t2); ok('another traveller cannot open the trip (404)', r.s===404, r);
  r=await api('PATCH','/trips/'+tid,{title:'Hacked'},S.t2); ok('another traveller cannot edit the trip (404)', r.s===404, r);
  r=await api('POST','/trips/'+tid+'/items',{title:'Temple',day:5},S.tt); ok('item day outside trip → 400 errors.day', r.s===400&&r.b.errors?.day, r.b);
  r=await api('POST','/trips/'+tid+'/items',{title:'Temple',day:1,type:'sightseeing',startTime:'25:00'},S.tt); ok('bad time → 400 errors.startTime', r.s===400&&r.b.errors?.startTime, r.b);
  const a=await api('POST','/trips/'+tid+'/items',{title:'Kiyomizu',day:1,type:'sightseeing',startTime:'07:00',estimatedCost:'800',location:{name:'Kiyomizu-dera',lat:'34.99',lng:'135.78'}},S.tt);
  const b=await api('POST','/trips/'+tid+'/items',{title:'Lunch',day:1,type:'food',estimatedCost:1200},S.tt);
  const c=await api('POST','/trips/'+tid+'/items',{title:'Gion walk',day:1},S.tt);
  ok('add 3 items → orders 0,1,2 and location numbers', [a,b,c].every(x=>x.s===201)&&a.b.data.order===0&&c.b.data.order===2&&a.b.data.location.lat===34.99, [a.b,c.b]);
  r=await api('PUT','/trips/'+tid+'/items/reorder',{day:1,orderedIds:[c.b.data._id,a.b.data._id,b.b.data._id]},S.tt); ok('reorder day 1', r.s===200, r);
  r=await api('PUT','/trips/'+tid+'/items/reorder',{day:1,orderedIds:[c.b.data._id]},S.tt); ok('reorder with wrong ids → 400', r.s===400, r);
  r=await api('GET','/trips/'+tid,undefined,S.tt); ok('trip detail items in new order + itemCount/plannedCost', r.s===200&&r.b.data.items.map(i=>i.title).join()==='Gion walk,Kiyomizu,Lunch'&&r.b.data.itemCount===3&&r.b.data.plannedCost===2000, r.b.data&&r.b.data.items.map(i=>i.title));
  r=await api('PATCH','/trips/'+tid+'/items/'+a.b.data._id,{...a.b.data,day:2},S.tt); ok('move item to day 2 (order 0 there)', r.s===200&&r.b.data.day===2&&r.b.data.order===0, r.b);
  r=await api('GET','/trips/'+tid+'/items',undefined,S.tt); ok('day 1 renumbered 0,1 after move', r.s===200&&r.b.data.filter(i=>i.day===1).map(i=>i.order).join()==='0,1', r.b);
  r=await api('PATCH','/trips/'+tid,{endDate:'2027-05-01'},S.tt); ok('shrinking dates with items on removed days → 400', r.s===400&&r.b.errors?.endDate, r.b);
  r=await api('PATCH','/trips/'+tid,{endDate:'2027-05-05',title:'QA Kyoto trip'},S.tt); ok('extend trip (partial PATCH) → days=5', r.s===200&&r.b.data.days===5&&r.b.data.title==='QA Kyoto trip', r.b);
  r=await api('POST','/trips/'+tid+'/expenses',{title:'',category:'nope',amount:0,date:''},S.tt); ok('expense validation 400', r.s===400&&r.b.errors?.title&&r.b.errors?.category&&r.b.errors?.amount&&r.b.errors?.date, r.b);
  const e1=await api('POST','/trips/'+tid+'/expenses',{title:'Train pass',category:'transport',amount:'12000',date:'2027-05-01'},S.tt);
  const e2=await api('POST','/trips/'+tid+'/expenses',{title:'Ramen',category:'food',amount:900.4,date:'2027-05-02'},S.tt);
  ok('add expenses', e1.s===201&&e2.s===201&&e2.b.data.amount===900, [e1.b,e2.b]);
  r=await api('GET','/trips/'+tid+'/expenses',undefined,S.tt); ok('expense summary budget/spent/remaining/byCategory(6)', r.s===200&&r.b.summary.spent===12900&&r.b.summary.remaining===37100&&r.b.summary.byCategory.length===6&&r.b.data[0].date==='2027-05-02', r.b.summary);
  r=await api('PATCH','/trips/'+tid+'/expenses/'+e2.b.data._id,{amount:1000},S.tt); ok('edit expense (partial)', r.s===200&&r.b.data.amount===1000, r.b);
  r=await api('DELETE','/trips/'+tid+'/expenses/'+e2.b.data._id,undefined,S.t2); ok('other traveller cannot delete expense (404)', r.s===404, r);
  r=await api('GET','/trips/'+tid,undefined,S.tt); ok('trip spent updates', r.b.data.spent===13000, r.b.data&&r.b.data.spent);
  r=await api('DELETE','/trips/'+tid+'/items/'+b.b.data._id,undefined,S.tt); ok('delete item', r.s===200, r);
  r=await api('DELETE','/trips/'+tid,undefined,S.tt); ok('delete trip', r.s===200, r);
  r=await api('GET','/trips/'+tid+'/items',undefined,S.tt); ok('deleted trip → items 404', r.s===404, r);
  r=await api('GET','/trips/not-an-id',undefined,S.tt); ok('malformed id → 404 not 500', r.s===404, r);
}

async function part3() {
  const ok=__ok, api=__api, S=__S;
  const future=(days)=>{const d=new Date();d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)}
  // --- partner package lifecycle
  let r=await api('POST','/partner/packages',{title:'x',itinerary:[{title:''}],durationDays:2,cancellationTiers:[{daysBefore:5,refundPercent:100},{daysBefore:10,refundPercent:50}]},S.pt);
  ok('package validation → 400 keys (title, destinationSlug, itinerary_0_title, cancellationTiers…)', r.s===400&&r.b.errors?.title&&r.b.errors?.destinationSlug&&r.b.errors?.itinerary_0_title&&r.b.errors?.cancellationTiers&&r.b.errors?.pricePerPerson, r.b);
  const body={title:'QA Seat Test Escape',destinationSlug:'kyoto',category:'heritage',summary:'A QA package used to test seat limits and booking rules.',durationDays:2,pricePerPerson:20000,maxGroupSize:4,inclusions:['Guide',' '],exclusions:[],itinerary:[{title:'Arrive',description:'x'},{title:'Leave'}],images:['1493976040374-85c8e12f0c0e'],cancellationTiers:[{daysBefore:30,refundPercent:100},{daysBefore:14,refundPercent:50}],partner:'000000000000000000000000',status:'published',rating:5};
  r=await api('POST','/partner/packages',body,S.pt);
  ok('create package → draft, partner from token (ignores body partner/status/rating), policy text', r.s===201&&r.b.data.status==='draft'&&r.b.data.partner.name==='Aurelia Journeys'&&r.b.data.rating===null&&/Full refund up to 30 days/.test(r.b.data.cancellationPolicy)&&r.b.data.inclusions.length===1, r.b);
  const kid=r.b.data._id; S.kid=kid; S.kslug=r.b.data.slug;
  r=await api('POST','/partner/packages/'+kid+'/submit',undefined,S.pt); ok('submit without departure → 409', r.s===409, r);
  r=await api('POST','/partner/packages/'+kid+'/departures',{startDate:'2020-01-01',seatsTotal:9},S.pt); ok('departure validation (past date, seats>group) 400', r.s===400&&r.b.errors?.startDate&&r.b.errors?.seatsTotal, r.b);
  r=await api('POST','/partner/packages/'+kid+'/departures',{startDate:future(60),seatsTotal:3},S.pt); ok('add departure (3 seats) returns id', r.s===201&&r.b.data.id&&r.b.data.seatsLeft===3, r.b);
  S.dep=r.b.data.id;
  r=await api('POST','/partner/packages/'+kid+'/departures',{startDate:future(60),seatsTotal:2},S.pt); ok('duplicate departure date 400', r.s===400, r);
  r=await api('PATCH','/partner/packages/'+kid,{...body,title:'Hijack'},S.pt2); ok('other partner cannot edit package (404)', r.s===404, r);
  r=await api('GET','/partner/packages/'+kid,undefined,S.pt2); ok('other partner cannot view package (404)', r.s===404, r);
  r=await api('POST','/partner/packages/'+kid+'/submit',undefined,S.pt); ok('submit → pending_review', r.s===200&&r.b.data.status==='pending_review', r.b);
  r=await api('GET','/packages/'+S.kslug); ok('pending package not public', r.s===404, r);
  r=await api('PATCH','/admin/packages/'+kid+'/status',{status:'rejected',moderationNote:'short'},S.at); ok('reject needs 10-char note (400)', r.s===400&&r.b.errors?.moderationNote, r.b);
  r=await api('PATCH','/admin/packages/'+kid+'/status',{status:'published'},S.at); ok('admin publishes', r.s===200&&r.b.data.status==='published', r.b);
  r=await api('GET','/packages/'+S.kslug); ok('published package visible publicly', r.s===200, r);
  r=await api('GET','/partner/packages',undefined,S.pt); ok('partner list has openDepartures/pendingRequests', r.s===200&&r.b.data.some(p=>p._id===kid&&p.openDepartures===1&&p.pendingRequests===0), r.b&&r.b.total);
  // --- bookings
  const t3email=`qa.t3.${S.stamp}@example.com`;
  r=await api('POST','/auth/register',{name:'QA Second Traveller',email:t3email,password:'Qa-pass123',role:'traveller'}); S.t3=r.b.token;
  const people=(n)=>Array.from({length:n},(_,i)=>({fullName:'QA Person '+(i+1),age:30}));
  const book=(t,n,extra={})=>api('POST','/bookings',{packageId:kid,departureId:S.dep,travellersCount:n,travellerDetails:people(n),contact:{email:'qa@example.com',phone:'+91 98765 43210'},acceptPolicy:true,idempotencyKey:'k'+Math.random(),...extra},t);
  r=await book(S.tt,2,{acceptPolicy:false,travellerDetails:[{fullName:'A',age:200}],contact:{email:'bad',phone:'1'}});
  ok('booking validation 400 (acceptPolicy, traveller_0_name/age, email, phone, travellerDetails)', r.s===400&&r.b.errors?.acceptPolicy&&r.b.errors?.traveller_0_name&&r.b.errors?.traveller_0_age&&r.b.errors?.email&&r.b.errors?.phone&&r.b.errors?.travellerDetails, r.b);
  r=await book(S.tt,5); ok('more travellers than group size → 400', r.s===400&&r.b.errors?.travellersCount, r.b);
  r=await book(S.tt,4); ok('more travellers than seats left (3) → 409', r.s===409&&r.b.errors?.travellersCount, r.b);
  r=await book(S.pt,1); ok('partner cannot book (403)', r.s===403, r);
  r=await api('POST','/bookings',{packageId:kid,departureId:S.dep,travellersCount:2,travellerDetails:people(2),contact:{email:'qa@example.com',phone:'+91 98765 43210'},acceptPolicy:true,idempotencyKey:'fixed-key-'+S.stamp,pricePerPerson:1,totalAmount:1},S.tt);
  ok('create booking → pending_payment, server price (ignores body price), reference format', r.s===201&&r.b.data.status==='pending_payment'&&r.b.data.totalAmount===40000&&/^VYR-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/.test(r.b.data.reference), r.b);
  const b1=r.b.data; S.b1=b1._id;
  r=await api('POST','/bookings',{packageId:kid,departureId:S.dep,travellersCount:2,travellerDetails:people(2),contact:{email:'qa@example.com',phone:'+91 98765 43210'},acceptPolicy:true,idempotencyKey:'fixed-key-'+S.stamp},S.tt);
  ok('same idempotencyKey → 409', r.s===409, r);
  r=await book(S.tt,1); ok('second active booking same departure → 409 with existingId', r.s===409&&r.b.errors?.existingId===b1._id, r.b);
  r=await api('GET','/bookings/'+b1._id,undefined,S.t3); ok('other traveller cannot open booking (404)', r.s===404, r);
  r=await api('GET','/partner/bookings',undefined,S.pt); ok('unpaid booking hidden from partner list', r.s===200&&!r.b.data.some(b=>b._id===b1._id), r.b&&r.b.total);
  r=await api('POST','/payments/mock',{bookingId:b1._id,outcome:'failure'},S.tt); ok('mock payment failure → 402, still pending', r.s===402, r);
  r=await api('POST','/payments/mock',{bookingId:b1._id,outcome:'success'},S.t3); ok('cannot pay someone else\'s booking (404)', r.s===404, r);
  r=await api('POST','/payments/mock',{bookingId:b1._id,outcome:'maybe'},S.tt); ok('unknown payment outcome → 400', r.s===400&&r.b.errors?.outcome, r.b);
  r=await api('POST','/payments/mock',{bookingId:{$ne:null},outcome:'success'},S.tt); ok('object as bookingId → 404 (no query injection)', r.s===404, r);
  // Two payment requests for the SAME booking at the same moment: exactly one may succeed.
  const [pa,pb]=await Promise.all([api('POST','/payments/mock',{bookingId:b1._id,outcome:'success'},S.tt),api('POST','/payments/mock',{bookingId:b1._id,outcome:'success'},S.tt)]);
  ok('RACE: same booking paid twice at once → one 200, one 409', [pa.s,pb.s].sort().join()==='200,409', [pa.s,pb.s,pa.b?.message,pb.b?.message]);
  r=pa.s===200?pa:pb;
  ok('mock payment success → requested, payment MOCK paid', r.s===200&&r.b.data.status==='requested'&&r.b.data.payment.status==='paid'&&r.b.data.payment.method==='MOCK'&&r.b.data.payment.transactionId.startsWith('MOCK-')&&!r.b.data.paymentLockedAt, r.b);
  r=await api('POST','/payments/mock',{bookingId:b1._id,outcome:'success'},S.tt); ok('paying twice → 409', r.s===409, r);
  r=await api('GET','/packages/'+S.kslug); ok('seats reserved: seatsLeft 1', r.b.data.departures[0].seatsLeft===1&&r.b.data.departures[0].seatsBooked===2, r.b.data&&r.b.data.departures);
  // concurrency: two travellers each want the last seat
  const c1=await book(S.t2,1), c2=await book(S.t3,1);
  ok('two 1-seat bookings created (unpaid hold no seats)', c1.s===201&&c2.s===201, [c1.b,c2.b]);
  const [p1,p2]=await Promise.all([api('POST','/payments/mock',{bookingId:c1.b.data._id,outcome:'success'},S.t2),api('POST','/payments/mock',{bookingId:c2.b.data._id,outcome:'success'},S.t3)]);
  ok('RACE: simultaneous payments for the last seat → exactly one 200 and one 409', [p1.s,p2.s].sort().join()==='200,409', [p1.s,p2.s,p1.b?.message,p2.b?.message]);
  r=await api('GET','/packages/'+S.kslug); ok('no overbooking: seatsBooked 3 of 3', r.b.data.departures[0].seatsBooked===3&&r.b.data.departures[0].seatsLeft===0, r.b.data.departures);
  const loser=p1.s===409?{b:c1.b.data,t:S.t2}:{b:c2.b.data,t:S.t3}; const winner=p1.s===200?{b:c1.b.data,t:S.t2}:{b:c2.b.data,t:S.t3};
  r=await api('POST','/bookings/'+loser.b._id+'/cancel',undefined,loser.t); ok('cancel unpaid booking', r.s===200&&r.b.data.status==='cancelled', r.b);
  r=await api('POST','/bookings/'+b1._id+'/cancel',undefined,S.tt); ok('cannot directly cancel a paid booking (409)', r.s===409, r);
  // partner actions
  r=await api('GET','/partner/bookings?status=requested&q=QA Seat',undefined,S.pt); ok('partner sees requested bookings, search by package title', r.s===200&&r.b.data.some(b=>b._id===b1._id)&&r.b.data[0].travellerInfo&&r.b.data[0].packageInfo, r.b&&r.b.total);
  r=await api('PATCH','/partner/bookings/'+b1._id+'/confirm',undefined,S.pt2); ok('other partner cannot confirm (404)', r.s===404, r);
  r=await api('PATCH','/partner/bookings/'+b1._id+'/confirm',undefined,S.pt); ok('partner confirms', r.s===200&&r.b.data.status==='confirmed', r.b);
  r=await api('PATCH','/partner/bookings/'+winner.b._id+'/reject',{partnerNote:'short'},S.pt); ok('reject needs note (400)', r.s===400&&r.b.errors?.partnerNote, r.b);
  r=await api('PATCH','/partner/bookings/'+winner.b._id+'/reject',{partnerNote:'Group is full for this QA date.'},S.pt); ok('partner rejects → refunded 100%', r.s===200&&r.b.data.status==='rejected'&&r.b.data.payment.status==='refunded'&&r.b.data.payment.refundAmount===20000, r.b);
  r=await api('GET','/packages/'+S.kslug); ok('reject released 1 seat', r.b.data.departures[0].seatsBooked===2, r.b.data.departures);
  r=await api('GET','/bookings/'+b1._id,undefined,S.tt); ok('booking detail: packageInfo, partnerInfo, daysUntilDeparture, refundPercentNow=100, tripId null, seatsLeftOnDeparture', r.s===200&&r.b.data.packageInfo.title==='QA Seat Test Escape'&&r.b.data.partnerInfo.name==='Aurelia Journeys'&&r.b.data.daysUntilDeparture===60&&r.b.data.refundPercentNow===100&&r.b.data.tripId===null&&r.b.data.seatsLeftOnDeparture===1, r.b.data);
  r=await api('GET','/bookings/'+b1._id,undefined,S.pt); ok('owning partner can open booking', r.s===200, r);
  r=await api('GET','/bookings/'+b1._id,undefined,S.pt2); ok('other partner cannot open booking (404)', r.s===404, r);
  r=await api('POST','/trips/from-booking/'+b1._id,undefined,S.tt); ok('trip from booking: dates, itinerary items, expense', r.s===201&&r.b.data.startDate===future(60)&&r.b.data.endDate===future(61)&&r.b.data.itemCount===2&&r.b.data.spent===40000&&r.b.data.status==='booked', r.b.data);
  S.fromTrip=r.b.data._id;
  r=await api('POST','/trips/from-booking/'+b1._id,undefined,S.tt); ok('trip from booking again → same trip', r.s===200&&r.b.data._id===S.fromTrip, r.b);
  r=await api('POST','/bookings/'+b1._id+'/cancel-request',{reason:'short'},S.tt); ok('cancel request needs 10-char reason', r.s===400&&r.b.errors?.reason, r.b);
  r=await api('POST','/bookings/'+b1._id+'/cancel-request',{reason:'QA testing the cancellation flow.'},S.tt); ok('cancel request → cancellation_requested, refundPercent 100', r.s===200&&r.b.data.status==='cancellation_requested'&&r.b.data.cancellation.refundPercent===100, r.b);
  r=await api('PATCH','/partner/bookings/'+b1._id+'/cancellation',{approve:false},S.pt); ok('partner declines → confirmed', r.s===200&&r.b.data.status==='confirmed', r.b);
  r=await api('POST','/bookings/'+b1._id+'/cancel-request',{reason:'QA testing the cancellation flow again.'},S.tt);
  r=await api('PATCH','/partner/bookings/'+b1._id+'/cancellation',{approve:true},S.pt); ok('partner approves → cancelled, refund 100%', r.s===200&&r.b.data.status==='cancelled'&&r.b.data.payment.refundAmount===40000, r.b);
  r=await api('GET','/packages/'+S.kslug); ok('approved cancellation released seats → 0 booked', r.b.data.departures[0].seatsBooked===0, r.b.data.departures);
  r=await api('PATCH','/admin/bookings/'+b1._id+'/status',{status:'confirmed',note:'trying'},S.at); ok('admin cannot move cancelled → confirmed (409)', r.s===409, r);
  r=await api('GET','/bookings/mine?status=active',undefined,S.tt); ok('my active bookings list', r.s===200&&r.b.data.every(b=>['pending_payment','requested','confirmed','cancellation_requested'].includes(b.status)), r.b&&r.b.total);
  r=await api('GET','/payments/history',undefined,S.tt); ok('payment history: paid/refunded only, newest first', r.s===200&&r.b.data.every(b=>b.payment.status!=='unpaid')&&r.b.data[0]._id===b1._id, r.b&&r.b.data&&r.b.data.length);
  // maintenance mode
  const st=(await api('GET','/admin/settings',undefined,S.at)).b.data;
  r=await api('PATCH','/admin/settings',{...st,maintenanceMode:true},S.at); ok('admin enables maintenance', r.s===200&&r.b.data.maintenanceMode===true, r.b);
  r=await book(S.t2,1); ok('maintenance → POST /bookings 503', r.s===503, r);
  r=await api('PATCH','/admin/settings',{...st,maintenanceMode:false},S.at); ok('maintenance off', r.s===200&&r.b.data.maintenanceMode===false, r);
  r=await api('PATCH','/partner/packages/'+kid+'/departures/'+S.dep,{seatsTotal:0},S.pt); ok('departure seats validation', r.s===400, r);
  r=await api('PATCH','/partner/packages/'+kid+'/departures/'+S.dep,{isOpen:false},S.pt); ok('close departure', r.s===200&&r.b.data.isOpen===false, r.b);
  r=await book(S.t2,1); ok('closed departure → 400 departureId', r.s===400&&r.b.errors?.departureId, r.b);
}

async function part4() {
  const ok=__ok, api=__api, S=__S;
  // --- reviews (seed: Aarav has a completed, unreviewed Kerala booking)
  let r=await api('GET','/reviews/eligible',undefined,S.tt);
  if (r.s===200&&r.b.data.length===0) __blocked('eligible reviews: completed booking without review','needs fresh demo data (npm run seed:reset)'); else ok('eligible reviews: completed booking without review', r.s===200&&r.b.data.length>=1&&r.b.data.every(b=>b.status==='completed'), r.b);
  const eb=r.b.data[0]; S.eb=eb;
  r=await api('POST','/reviews',{bookingId:S.b1,rating:5,comment:'QA review text long enough to pass validation.'},S.tt); ok('review non-completed booking → 409', r.s===409, r);
  if (!eb) {
    // The seeded traveller's only completed, unreviewed booking has already been reviewed by an earlier run.
    for (const n of ['review validation 400 (rating, comment)', "review someone else's booking → 404", 'create review → pending', 'duplicate review → 409', 'edit own pending review', 'my reviews with packageTitle/packageSlug', 'admin moderation queue', 'admin approves review', 'package reviewCount +1 and rating recalculated', 'cannot edit approved review (409)', 'partner who does not own the package cannot reply (404)', 'owning partner replies', 'partner reviews filter unanswered']) __blocked(n, 'needs fresh demo data (npm run seed:reset): no completed booking without a review')
  } else {
  
  r=await api('POST','/reviews',{bookingId:eb._id,rating:6,comment:'short'},S.tt); ok('review validation 400 (rating, comment)', r.s===400&&r.b.errors?.rating&&r.b.errors?.comment, r.b);
  r=await api('POST','/reviews',{bookingId:eb._id,rating:5,comment:'QA review text long enough to pass validation.'},S.t2); ok('review someone else\'s booking → 404', r.s===404, r);
  
  r=await api('POST','/reviews',{bookingId:eb._id,rating:4,title:'QA title',comment:'QA review text long enough to pass validation.'},S.tt); ok('create review → pending', r.s===201&&r.b.data.status==='pending', r.b);
  const rid=r.b.data._id;
  r=await api('POST','/reviews',{bookingId:eb._id,rating:4,comment:'QA review text long enough to pass validation.'},S.tt); ok('duplicate review → 409', r.s===409, r);
  r=await api('PATCH','/reviews/'+rid,{rating:5,title:'QA title',comment:'Edited QA review text, still long enough.'},S.tt); ok('edit own pending review', r.s===200&&r.b.data.rating===5, r.b);
  r=await api('GET','/reviews/mine',undefined,S.tt); ok('my reviews with packageTitle/packageSlug', r.s===200&&r.b.data.some(x=>x._id===rid&&x.packageTitle&&x.packageSlug), r.b&&r.b.data&&r.b.data.length);
  const pkgSlug=eb.packageInfo.slug; const before=(await api('GET','/packages/'+pkgSlug)).b.data;
  r=await api('GET','/admin/reviews?status=pending',undefined,S.at); ok('admin moderation queue', r.s===200&&r.b.data.some(x=>x._id===rid), r.b&&r.b.total);
  r=await api('PATCH','/admin/reviews/'+rid+'/status',{status:'approved'},S.at); ok('admin approves review', r.s===200&&r.b.data.status==='approved', r.b);
  const after=(await api('GET','/packages/'+pkgSlug)).b.data;
  ok('package reviewCount +1 and rating recalculated', after.reviewCount===before.reviewCount+1&&typeof after.rating==='number', [before.rating,before.reviewCount,after.rating,after.reviewCount]);
  r=await api('PATCH','/reviews/'+rid,{rating:1,comment:'Trying to edit an approved review here.'},S.tt); ok('cannot edit approved review (409)', r.s===409, r);
  r=await api('PATCH','/partner/reviews/'+rid+'/reply',{partnerReply:'Thanks for the QA review!'},S.pt2); ok('partner who does not own the package cannot reply (404)', r.s===404, r);
  const owner=eb.partnerInfo; const ownerTok = owner.name==='Tidewater Escapes'? await __login('tidewater@voyara.demo') : owner.name==='Saffron Trails'? await __login('saffron@voyara.demo') : owner.name==='Northbound Expeditions'? S.pt2 : S.pt;
  r=await api('PATCH','/partner/reviews/'+rid+'/reply',{partnerReply:'Thanks for the QA review!'},ownerTok); ok('owning partner replies', r.s===200&&r.b.data.partnerReply==='Thanks for the QA review!', [owner.name,r.b]);
  r=await api('GET','/partner/reviews?unanswered=true',undefined,ownerTok); ok('partner reviews filter unanswered', r.s===200&&!r.b.data.some(x=>x._id===rid), r.b&&r.b.total);
  }
  // --- saved
  // Review moderation and partner replies on existing seeded reviews (work without fresh demo data)
  { const pr=await api('GET','/partner/reviews',undefined,S.pt); const rv=pr.b?.data?.[0];
    ok('partner sees approved reviews on own packages', pr.s===200&&rv&&rv.status==='approved'&&rv.packageTitle, pr.b&&pr.b.total);
    if (rv) {
      __blocked('partner replies to a review on own package', 'not run: it would change one of your existing reviews (existing reviews and bookings are never modified by the tests)')
      r=await api('PATCH','/partner/reviews/'+rv._id+'/reply',{partnerReply:'Not my package (QA).'},S.pt2); ok('other partner cannot reply (404)', r.s===404, r);
      __blocked('admin hides review → package reviewCount −1', 'not run: it would change one of your existing reviews (existing reviews and bookings are never modified by the tests)')
      __blocked('admin re-approves review → rating and count restored', 'not run: it would change one of your existing reviews (existing reviews and bookings are never modified by the tests)')
      r=await api('PATCH','/admin/reviews/'+rv._id+'/status',{status:'deleted'},S.at); ok('invalid moderation status → 400', r.s===400, r);
    }
  }
  const dests=(await api('GET','/destinations?limit=50')).b.data; const d=dests.find(x=>x.slug==='bali')||dests[0];
  r=await api('POST','/saved/toggle',{itemType:'destination',itemId:d._id},S.t2); ok('save destination → saved true', r.s===200&&r.b.saved===true, r.b);
  r=await api('GET','/saved',undefined,S.t2); ok('GET /saved shape {destinations,packages,ids}', r.s===200&&r.b.data.destinations.length===1&&Array.isArray(r.b.data.packages)&&r.b.data.ids.includes('destination:'+d._id), r.b);
  r=await api('POST','/saved/toggle',{itemType:'destination',itemId:d._id},S.t2); ok('toggle again → saved false', r.s===200&&r.b.saved===false, r.b);
  r=await api('POST','/saved/toggle',{itemType:'planet',itemId:d._id},S.t2); ok('bad itemType → 400', r.s===400, r);
  r=await api('POST','/saved/toggle',{itemType:'destination',itemId:{$ne:null}},S.t2); ok('object as itemId → 404 (no query injection)', r.s===404, r);
  r=await api('POST','/reviews',{bookingId:{$ne:null},rating:5,comment:'An object instead of an id must be rejected.'},S.tt); ok('object as review bookingId → 404 (no query injection)', r.s===404, r);
  r=await api('GET','/packages?maxPrice=abc'); ok('non-numeric maxPrice → 400', r.s===400&&r.b.errors?.maxPrice, r);
  r=await api('GET','/destinations?month=13'); ok('month outside 1–12 → 400', r.s===400&&r.b.errors?.month, r);
  r=await api('POST','/auth/login',{email:'traveller@voyara.demo',password:{$gt:''}}); ok('object as login password → 400', r.s===400, r);
  r=await api('GET','/saved',undefined,S.tt); ok('seeded saved items for Aarav (2 destinations, 1 package)', r.s===200&&r.b.data.destinations.length===2&&r.b.data.packages.length===1, r.b&&r.b.data&&r.b.data.ids);
  // --- recommendations
  r=await api('GET','/destinations/recommended',undefined,S.tt); ok('recommendations: ≤3, match interests, exclude saved', r.s===200&&r.b.data.length<=3&&r.b.data.every(x=>x.matched.length>0), r.b);
  // --- notifications
  r=await api('GET','/notifications?limit=50',undefined,S.pt); ok('partner notifications include new booking request + unreadCount', r.s===200&&typeof r.b.unreadCount==='number'&&r.b.data.some(n=>/QA Seat Test Escape/.test(n.message)), r.b&&r.b.unreadCount);
  const n0=r.b.data.find(n=>!n.isRead);
  r=await api('PATCH','/notifications/'+n0._id+'/read',{isRead:true},S.pt); ok('mark read', r.s===200&&r.b.data.isRead===true, r.b);
  r=await api('PATCH','/notifications/'+n0._id+'/read',{isRead:false},S.pt); ok('mark unread', r.s===200&&r.b.data.isRead===false, r.b);
  r=await api('PATCH','/notifications/'+n0._id+'/read',{isRead:true},S.tt); ok('cannot mark someone else\'s notification (404)', r.s===404, r);
  r=await api('GET','/notifications?unread=true',undefined,S.t2); const before2=r.b.unreadCount;
  r=await api('PATCH','/notifications/read-all',undefined,S.t2); r=await api('GET','/notifications',undefined,S.t2); ok('read-all → unreadCount 0', r.b.unreadCount===0, [before2,r.b.unreadCount]);
  // --- profile
  r=await api('PATCH','/users/me',{name:'Q',phone:'12'},S.t2); ok('profile validation 400 (name, phone)', r.s===400&&r.b.errors?.name&&r.b.errors?.phone, r.b);
  r=await api('PATCH','/users/me',{name:'QA Traveller Two',phone:'+91 99999 88888',interests:['beaches','nonsense'],role:'admin',email:'x@y.z'},S.t2); ok('profile update ignores role/email, filters interests', r.s===200&&r.b.data.role==='traveller'&&r.b.data.email!=='x@y.z'&&r.b.data.interests.join()==='beaches', r.b);
  r=await api('PATCH','/users/me',{name:'Aurelia Owner',partnerProfile:{businessName:'Aurelia Journeys',city:'Mumbai',website:'notaurl',description:''}},S.pt); ok('partner website validation', r.s===400&&r.b.errors?.website, r.b);
  r=await api('POST','/users/me/travellers',{fullName:'Q',age:150},S.t2); ok('saved traveller validation', r.s===400&&r.b.errors?.fullName&&r.b.errors?.age, r.b);
  r=await api('POST','/users/me/travellers',{fullName:'QA Companion',age:'31'},S.t2); const stid=r.b.data?._id; ok('add saved traveller', r.s===201&&r.b.data.age===31, r.b);
  r=await api('POST','/users/me/travellers',{fullName:'qa companion',age:20},S.t2); ok('duplicate saved traveller name → 409', r.s===409&&r.b.errors?.fullName, r.b);
  r=await api('PATCH','/users/me/travellers/'+stid,{fullName:'QA Companion',age:32},S.t2); ok('edit saved traveller', r.s===200&&r.b.data.age===32, r.b);
  r=await api('DELETE','/users/me/travellers/'+stid,undefined,S.t2); r=await api('GET','/users/me/travellers',undefined,S.t2); ok('delete saved traveller', r.s===200&&r.b.data.length===0, r.b);
  r=await api('PATCH','/auth/change-password',{currentPassword:'wrong',newPassword:'New-pass123'},S.t2); ok('change password wrong current → 401 errors.currentPassword', r.s===401&&r.b.errors?.currentPassword, r.b);
  r=await api('PATCH','/auth/change-password',{currentPassword:'Qa-pass123',newPassword:'New-pass123'},S.t2); ok('change password → 200 with a fresh token', r.s===200&&typeof r.b.token==='string', r);
  const oldT2=S.t2; S.t2=r.b.token;
  r=await api('GET','/auth/me',undefined,oldT2); ok('token issued before the password change → 401', r.s===401, r);
  r=await api('GET','/auth/me',undefined,S.t2); ok('fresh token from change-password works', r.s===200, r);
  ok('login with new password works', !!(await __login(`qa.t.${S.stamp}@example.com`,'New-pass123')));
  r=await api('POST','/auth/forgot-password',{email:'nobody@example.com'}); const r2=await api('POST','/auth/forgot-password',{email:`qa.t.${S.stamp}@example.com`});
  ok('forgot-password: same message for unknown/known email, no link in response', r.s===200&&r2.s===200&&r.b.message===r2.b.message&&!r2.b.previewLink, [r.b,r2.b]);
  r=await api('POST','/auth/reset-password/invalidtoken',{password:'Another1pass'}); ok('reset with bad token → 400', r.s===400, r);
  r=await api('GET','/users/me/activity?limit=5',undefined,S.tt); ok('activity history', r.s===200&&r.b.data.length>0&&r.b.data.length<=5, r.b&&r.b.data&&r.b.data.length);
  // --- admin users & destinations
  r=await api('GET','/admin/users?role=partner',undefined,S.at); ok('admin users list with bookingCount/packageCount', r.s===200&&r.b.data.every(u=>u.role==='partner'&&typeof u.bookingCount==='number'&&typeof u.packageCount==='number'&&!('password' in u)), r.b&&r.b.total);
  const me=(await api('GET','/auth/me',undefined,S.at)).b.data;
  r=await api('PATCH','/admin/users/'+me._id+'/status',{status:'suspended'},S.at); ok('admin cannot suspend self (400)', r.s===400, r);
  r=await api('PATCH','/admin/users/'+S.t2id+'/status',{status:'suspended'},S.at); ok('admin suspends user', r.s===200&&r.b.data.status==='suspended', r.b);
  r=await api('GET','/trips',undefined,S.t2); ok('suspended user\'s existing token now blocked (403)', r.s===403, r);
  r=await api('PATCH','/admin/users/'+S.t2id+'/status',{status:'active'},S.at); ok('admin reactivates user', r.s===200, r);
  const monsoon=(await api('GET','/admin/users?unverified=true',undefined,S.at)).b.data.find(u=>u.email==='monsoon@voyara.demo');
  r=await api('PATCH','/admin/users/'+monsoon._id+'/partner-verify',{verified:true},S.at); ok('verify partner', r.s===200&&r.b.data.partnerProfile.verified===true, r.b);
  r=await api('PATCH','/admin/users/'+monsoon._id+'/partner-verify',{verified:false},S.at); ok('unverify partner (restore)', r.s===200&&r.b.data.partnerProfile.verified===false, r.b);
  const dbody={name:'QA Test Town '+S.stamp,country:'Testland',continent:'Asia',categories:['heritage'],tagline:'A place created by the QA test',description:'This destination exists only to test creating, editing, hiding and deleting destinations.',bestSeason:'All year',bestMonths:[1,2],images:['1493976040374-85c8e12f0c0e'],coordinates:{lat:'10',lng:'20'},startingPrice:''};
  r=await api('POST','/destinations',{...dbody,name:'Q',categories:['x'],coordinates:{lat:'200',lng:''}},S.at); ok('destination validation (name, categories, lat, lng)', r.s===400&&r.b.errors?.name&&r.b.errors?.categories&&r.b.errors?.lat&&r.b.errors?.lng, r.b);
  r=await api('POST','/destinations',dbody,S.at); ok('admin creates destination', r.s===201&&r.b.data.slug.startsWith('qa-test-town'), r.b); const did=r.b.data._id, dslug=r.b.data.slug;
  r=await api('POST','/destinations',dbody,S.at); ok('duplicate destination name → 400 errors.name', r.s===400&&r.b.errors?.name, r.b);
  r=await api('PATCH','/destinations/'+did,{isActive:false},S.at); ok('deactivate destination (partial PATCH)', r.s===200&&r.b.data.isActive===false, r.b);
  r=await api('GET','/destinations/'+dslug); ok('inactive destination hidden publicly', r.s===404, r);
  r=await api('GET','/admin/destinations?active=false',undefined,S.at); ok('admin sees inactive destinations', r.s===200&&r.b.data.some(x=>x._id===did), r.b&&r.b.total);
  r=await api('GET','/admin/destinations/'+did,undefined,S.at); ok('admin get destination by id', r.s===200, r);
  r=await api('DELETE','/destinations/'+did,undefined,S.at); ok('delete unused destination', r.s===200, r);
  const kyoto=dests.find(x=>x.slug==='kyoto');
  r=await api('DELETE','/destinations/'+kyoto._id,undefined,S.at); ok('delete destination in use → 409', r.s===409, r);
  // --- admin bookings & stats
  r=await api('GET','/admin/bookings?status=requested',undefined,S.at); ok('admin bookings list', r.s===200&&r.b.data.every(b=>b.status==='requested'), r.b&&r.b.total);
  r=await api('GET','/admin/bookings?q=QA Seat',undefined,S.at); ok('admin booking search', r.s===200&&r.b.total>=1, r.b&&r.b.total);
  // complete-past marks confirmed bookings whose dates have passed as completed, so it would change existing bookings.
  r=await api('POST','/admin/bookings/complete-past',undefined,S.tt); ok('complete-past is admin-only (traveller → 403)', r.s===403, r);
  __blocked('complete-past runs', 'not run: it would change your existing bookings whose dates have passed')
  r=await api('GET','/admin/stats',undefined,S.at); ok('admin stats shape', r.s===200&&r.b.data.users.travellers>=4&&r.b.data.bookings.byStatus.length===7&&r.b.data.bookingsByMonth.length===6&&Array.isArray(r.b.data.topDestinations)&&r.b.data.recentActivity.length>0, r.b&&r.b.data);
  r=await api('GET','/partner/stats',undefined,S.pt); ok('partner stats shape', r.s===200&&r.b.data.packages.published>=1&&r.b.data.bookingsByMonth.length===6&&Array.isArray(r.b.data.upcomingDepartures), r.b&&r.b.data);
  r=await api('GET','/admin/packages?status=pending_review',undefined,S.at); ok('admin package queue (Venice pending)', r.s===200&&r.b.data.some(p=>p.slug==='venice-lagoon-weekend'), r.b&&r.b.total);
  r=await api('PATCH','/admin/packages/'+S.kid+'/featured',{featured:true},S.at); ok('feature published package', r.s===200&&r.b.data.featured===true, r.b);
  r=await api('POST','/contact',{name:'Q',email:'qa@example.com',topic:'general',message:'short'}); ok('contact validation', r.s===400&&r.b.errors?.name&&r.b.errors?.message, r.b);
  r=await api('POST','/contact',{name:'QA Tester',email:'qa@example.com',topic:'general',message:'This is a QA contact message, please ignore.'}); ok('contact message stored', r.s===201, r);
  r=await api('POST','/newsletter',{email:'qa.news@example.com'}); const r3=await api('POST','/newsletter',{email:'qa.news@example.com'}); ok('newsletter subscribe (idempotent)', r.s===201&&r3.s===201, [r.b,r3.b]);
  // --- cleanup of QA package
  r=await api('PATCH','/admin/packages/'+S.kid+'/status',{status:'archived'},S.at); ok('cleanup: archive QA package', r.s===200&&r.b.data.status==='archived'&&r.b.data.featured===false, r.b);
  r=await api('DELETE','/trips/'+S.fromTrip,undefined,S.tt); ok('cleanup: delete QA trip', r.s===200, r);
}

for (const part of [part1, part2, part3, part4]) {
  try {
    await part()
  } catch (err) {
    __ok(`${part.name} stopped with an error: ${err.message}`, false, err.stack)
    break
  }
}
const failed = __R.filter((r) => r.pass === false)
const blocked = __R.filter((r) => r.pass === null)
const passed = __R.filter((r) => r.pass === true)
console.log(`\nPASS ${passed.length}   FAIL ${failed.length}   BLOCKED ${blocked.length}   (total ${__R.length})`)
failed.forEach((f) => console.log(`FAIL     ${f.n}\n         ${f.d}`))
process.exitCode = failed.length ? 1 : 0
