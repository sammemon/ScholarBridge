import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

// Only the test server receives these values. All requests to the reserved
// .invalid host are intercepted inside the isolated browser context.
const server = await createServer({
  root: 'apps/admin',
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://fixture.invalid'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('public-test-fixture'),
  },
  server: { host: '127.0.0.1', port: 0 },
});

async function checkCredentialSetup(browser, mode) {
  const page = await browser.newPage();
  const activation = mode === 'activation';
  const email = 'setup@example.invalid';
  const password = 'Fixture-only-password-42!';
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const user = {
    id: '00000000-0000-4000-8000-000000000002',
    aud: 'authenticated',
    role: 'authenticated',
    email,
    app_metadata: {},
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const token = [encode({ alg: 'HS256', typ: 'JWT' }), encode({ sub: user.id, role: 'authenticated', exp: expires }), 'fixture'].join('.');
  const session = { access_token: token, refresh_token: 'setup-fixture', token_type: 'bearer', expires_in: 3600, expires_at: expires, user };
  const requests = [];
  try {
    await page.route('https://fixture.invalid/**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const method = request.method();
      if (method === 'OPTIONS') {
        return route.fulfill({
          status: 204,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
            'access-control-allow-headers': '*',
          },
        });
      }
      const body = request.postData() ? request.postDataJSON() : {};
      requests.push({ method, path: url.pathname, body, scope: url.searchParams.get('scope'), authorization: request.headers().authorization });
      if (url.pathname === '/auth/v1/verify' && method === 'POST') {
        if (body.token === '000000') {
          return route.fulfill({ status: 403, json: { code: 'otp_expired', msg: 'Invalid or expired code' } });
        }
        return route.fulfill({ json: session });
      }
      if (url.pathname === '/auth/v1/user' && ['GET', 'PUT'].includes(method)) return route.fulfill({ json: user });
      if (url.pathname === '/auth/v1/recover' && method === 'POST') return route.fulfill({ json: {} });
      if (url.pathname === '/auth/v1/logout' && method === 'POST') return route.fulfill({ status: 204 });
      return route.fulfill({ status: 404, json: { message: 'Unexpected fixture request' } });
    });
    await page.goto(server.resolvedUrls.local[0]);
    await page.getByRole('heading', { name: 'Administrator sign in', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Activate account', exact: true }).count(), 0);
    if (activation) {
      await page.goto(new URL('?setup=activation', server.resolvedUrls.local[0]).href);
      await page.getByRole('heading', { name: 'Activate account', exact: true }).waitFor();
    } else {
      await page.getByRole('button', { name: 'Forgot password', exact: true }).click();
    }
    await page.getByLabel('Email address').fill(email);
    if (!activation) await page.getByRole('button', { name: 'Send recovery code', exact: true }).click();

    const codeLabel = activation ? 'Confirmation code' : 'Recovery code';
    const verify = page.getByRole('button', { name: `Verify ${codeLabel.toLowerCase()}`, exact: true });
    await page.getByLabel(codeLabel, { exact: true }).fill('000000');
    await verify.click();
    await page.getByText('Invalid or expired code', { exact: true }).waitFor();
    assert.equal(await page.getByLabel('New password', { exact: true }).count(), 0);
    await page.getByLabel(codeLabel, { exact: true }).fill('123456');
    await verify.click();
    await page.getByLabel('New password', { exact: true }).fill(password);
    await page.getByLabel('Confirm new password', { exact: true }).fill(password);
    assert.equal(requests.some(({ path }) => path.startsWith('/rest/v1/')), false);
    await page.getByRole('button', { name: 'Set password', exact: true }).click();
    await page.getByRole('heading', { name: 'Administrator sign in', exact: true }).waitFor();
    await page.reload();
    await page.getByRole('heading', { name: 'Administrator sign in', exact: true }).waitFor();

    const written = requests.filter(({ method }) => method === 'POST' || method === 'PUT');
    const codes = written.filter(({ path }) => path === '/auth/v1/verify');
    assert.deepEqual(codes.map(({ body }) => ({ email: body.email, type: body.type, token: body.token })), [
      { email, type: activation ? 'email' : 'recovery', token: '000000' },
      { email, type: activation ? 'email' : 'recovery', token: '123456' },
    ]);
    const recovery = written.filter(({ path }) => path === '/auth/v1/recover');
    assert.deepEqual(recovery.map(({ body }) => body.email), activation ? [] : [email]);
    assert.equal(written.some(({ path }) => path === '/auth/v1/resend'), false);
    const update = written.find(({ method, path }) => method === 'PUT' && path === '/auth/v1/user');
    assert.equal(update?.body.password, password);
    assert.equal(update?.authorization, `Bearer ${token}`);
    const logout = written.find(({ path }) => path === '/auth/v1/logout');
    assert.equal(logout?.scope, 'local');
    assert.equal(logout?.authorization, `Bearer ${token}`);
    assert.equal(requests.some(({ path }) => path.startsWith('/rest/v1/')), false);
  } finally {
    await page.close();
  }
}

await server.listen();
let browser;
function academicRecordPdf() {
  const stream = 'BT /F1 16 Tf 40 730 Td (Sample Student - Fixture University) Tj 0 -24 Td (SB-001 SGPA 3.20 CGPA 3.60) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  return Buffer.from(`${pdf}xref\n0 6\n0000000000 65535 f \n${offsets.join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`);
}

try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
  for (const role of ['student', 'admin']) {
    const page = await browser.newPage();
    const id = '00000000-0000-4000-8000-000000000001';
    const application = {user_id:id, scholarship:'Test award', biography:'Verification fixture', evidence_path:id+'/test.pdf', status:'submitted'};
    const packet = { ...application, user_id:'00000000-0000-4000-8000-000000000002', scholarship:'Structured award', evidence_path:id+'/award.png', profiles:{full_name:'Sample Student'}, verification_packet:{institution:'Fixture University',student_number:'SB-001',term:'Fall 2026',grade_status:'reported',sgpa:3.2,cgpa:3.6,scale:4,identity_path:id+'/identity.png',record_path:id+'/record.pdf'} };
    const studentCases = [
      { id: 'legacy-student', institution: 'Fixture University', academic_status: 'Currently enrolled', evidence_path: id+'/identity.png', profiles: {full_name:'Legacy student'}, status:'submitted' },
      { id: 'complete-student', institution: 'Fixture University', academic_status: 'Currently enrolled', evidence_path: id+'/record.pdf', verification_packet: packet.verification_packet, profiles: {full_name:'Complete student'}, status:'submitted' },
    ];
    const png = Buffer.from(await page.evaluate(() => {
      const canvas=document.createElement('canvas');canvas.width=1100;canvas.height=540;
      const context=canvas.getContext('2d');context.fillStyle='white';context.fillRect(0,0,1100,540);
      context.fillStyle='black';context.font='46px Arial';
      ['Fixture University','Sample Student','SB-001','SGPA 3.20','CGPA 3.60'].forEach((line,index)=>context.fillText(line,42,89+index*85));
      return canvas.toDataURL('image/png').split(',')[1];
    }), 'base64');
    const expires = Math.floor(Date.now()/1000)+3600;
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const token = [encode({alg:'HS256',typ:'JWT'}), encode({sub:id,role:'authenticated',exp:expires}), 'fixture'].join('.');
    const writes=[];
    const studentWrites=[];
    let evidenceReads=0;
    await page.route('https://fixture.invalid/**',async route=>{
      const request=route.request(), path=new URL(request.url()).pathname;
      if(path.startsWith('/storage/v1/object/') && path.endsWith('/mentor-evidence/'+id+'/test.pdf')){
        evidenceReads++;
        return route.fulfill({status:200,contentType:'application/pdf',body:evidenceReads===1?'wrong format':'%PDF-1.7\nfixture'});
      }
      if(path.startsWith('/storage/v1/object/') && path.endsWith('.png')) return route.fulfill({status:200,contentType:'image/png',body:png});
      if(path.startsWith('/storage/v1/object/') && path.endsWith('/record.pdf')) return route.fulfill({status:200,contentType:'application/pdf',body:academicRecordPdf()});
      let data=[];
      if(path==='/auth/v1/token') data={access_token:token,refresh_token:'fixture',token_type:'bearer',expires_in:3600,expires_at:expires,user:{id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()}};
      if(path.endsWith('/profiles') && request.method()==='GET') data={role,full_name:'Test reviewer'};
      if(path.endsWith('/student_verifications')) {
        if(request.method()==='PATCH') {
          const requestedId = new URL(request.url()).searchParams.get('id');
          const row = studentCases.find(item => requestedId === 'eq.' + item.id);
          const decision = request.postDataJSON();
          assert.ok(row);
          Object.assign(row, decision);
          data=[{ id:row.id }];
          studentWrites.push({ id:row.id, ...decision });
        } else data=studentCases.filter(row=>row.status==='submitted');
      }
      if(path.endsWith('/mentor_applications')){
        if(request.method()==='PATCH'){const body=request.postDataJSON();writes.push(body);Object.assign(packet,body);data=[{user_id:packet.user_id}];}
        else data=[application,packet];
      }
      await route.fulfill({status:200,contentType:'application/json',headers:{'content-range':'0-0/1'},body:JSON.stringify(data)});
    });
    await page.goto(server.resolvedUrls.local[0]);
    await page.getByLabel('Email address').fill('test@example.invalid');
    await page.getByLabel('Password',{exact:true}).fill('local-test-password');
    await page.getByRole('button',{name:'Sign in'}).click();
    if(role==='student'){
      await page.getByText('Administrator access required.').waitFor();
      assert.equal(await page.getByRole('button',{name:'Approve',exact:true}).count(),0);
    } else {
      const legacy=page.locator('article').filter({has:page.getByRole('heading',{name:'Test award',exact:true})});
      const structured=page.locator('article').filter({has:page.getByRole('heading',{name:'Structured award',exact:true})});
      const approve=structured.getByRole('button',{name:'Approve',exact:true});
      const fileCheck=legacy.getByRole('button',{name:'Run evidence file check'});
      await fileCheck.click();
      await page.getByText('File check failed. The file signature and document format need review.').waitFor();
      await fileCheck.click();
      await page.getByText(/^PDF format verified/).waitFor();
      assert.equal(await legacy.getByRole('button',{name:'Approve',exact:true}).isEnabled(),false);
      await structured.getByRole('button',{name:'Analyze uploaded evidence',exact:true}).click();
      try {
        for (const label of ['University student ID', 'Official academic record']) {
          const findings = structured.locator('div[aria-live="polite"]').filter({has:page.getByText(label,{exact:true})});
          await findings.getByText('Cumulative GPA: matches the declared value.',{exact:true}).waitFor({timeout:60000});
        }
      } catch (error) {
        throw new Error(await structured.locator('.evidence-packet').innerText(), {cause:error});
      }
      await structured.getByLabel('University record export (JSON)').setInputFiles({name:'fixture-registrar.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({institution:'Fixture University',source_reference:'Fixture registrar',records:[{student_number:'SB-001',full_name:'Sample Student',term:'Fall 2026',sgpa:3.2,cgpa:3.7,scale:4}]}))});
      await structured.getByText(/Cumulative GPA.*Differs/).waitFor();
      await structured.getByText(/Identical upload to University student ID/).waitFor({timeout:60000});
      await structured.getByText(/Manual follow-up needed/).waitFor();
      assert.equal(writes.length,0);
      await approve.click();
      await page.getByText('Record a reason for this decision.').waitFor();
      assert.equal(writes.length,0);
      await structured.getByLabel('Decision reason').fill('Reviewed synthetic evidence');
      await approve.click();
      await page.getByText('Decision recorded.').waitFor();
      assert.deepEqual(writes,[{status:'approved',reason:'Reviewed synthetic evidence'}]);
      const legacyStudent=page.locator('article').filter({has:page.getByRole('heading',{name:'Legacy student',exact:true})});
      const completeStudent=page.locator('article').filter({has:page.getByRole('heading',{name:'Complete student',exact:true})});
      assert.equal(await legacyStudent.getByRole('button',{name:'Verify',exact:true}).isEnabled(),false);
      await legacyStudent.getByText(/Approval requires a separate university ID and academic record/).waitFor();
      await legacyStudent.getByRole('button',{name:'Request new evidence',exact:true}).click();
      await legacyStudent.getByRole('status').filter({hasText:/Enter a reason/}).waitFor();
      await legacyStudent.getByLabel('Student verification reason').fill('Please upload the academic record separately.');
      await legacyStudent.getByRole('button',{name:'Request new evidence',exact:true}).click();
      await legacyStudent.waitFor({state:'detached'});
      await completeStudent.getByLabel('Student verification reason').fill('Reviewed the synthetic ID and transcript.');
      await completeStudent.getByRole('button',{name:'Verify',exact:true}).click();
      await completeStudent.waitFor({state:'detached'});
      assert.deepEqual(studentWrites,[
        {id:'legacy-student',status:'changes_requested',reason:'Please upload the academic record separately.'},
        {id:'complete-student',status:'approved',reason:'Reviewed the synthetic ID and transcript.'},
      ]);
    }
    await page.close();
  }
  await checkCredentialSetup(browser, 'activation');
  await checkCredentialSetup(browser, 'recovery');
  console.log('Browser checks passed: role access, image and PDF evidence, registrar comparison, administrator review, activation, and password recovery.');
} finally { await browser?.close(); await server.close(); }
