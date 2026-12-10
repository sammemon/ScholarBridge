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
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
  for (const role of ['student', 'admin']) {
    const page = await browser.newPage();
    const id = '00000000-0000-4000-8000-000000000001';
    const application = {user_id:id, scholarship:'Test award', biography:'Verification fixture', evidence_path:id+'/test.pdf', status:'submitted'};
    const expires = Math.floor(Date.now()/1000)+3600;
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const token = [encode({alg:'HS256',typ:'JWT'}), encode({sub:id,role:'authenticated',exp:expires}), 'fixture'].join('.');
    const writes=[];
    let evidenceReads=0;
    await page.route('https://fixture.invalid/**',async route=>{
      const request=route.request(), path=new URL(request.url()).pathname;
      if(path.startsWith('/storage/v1/object/') && path.endsWith('/mentor-evidence/'+id+'/test.pdf')){
        evidenceReads++;
        return route.fulfill({status:200,contentType:'application/pdf',body:evidenceReads===1?'wrong format':'%PDF-1.7\nfixture'});
      }
      let data=[];
      if(path==='/auth/v1/token') data={access_token:token,refresh_token:'fixture',token_type:'bearer',expires_in:3600,expires_at:expires,user:{id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()}};
      if(path.endsWith('/profiles') && request.method()==='GET') data={role,full_name:'Test reviewer'};
      if(path.endsWith('/mentor_applications')){
        if(request.method()==='PATCH'){const body=request.postDataJSON();writes.push(body);Object.assign(application,body);data=[{user_id:id}];}
        else data=[application];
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
      const approve=page.getByRole('button',{name:'Approve',exact:true});
      const fileCheck=page.getByRole('button',{name:'Run evidence file check'});
      await fileCheck.click();
      await page.getByText('File check failed. The file signature and document format need review.').waitFor();
      await fileCheck.click();
      await page.getByText(/^PDF format verified/).waitFor();
      assert.equal(writes.length,0);
      await approve.click();
      await page.getByText('Record a reason for this decision.').waitFor();
      assert.equal(writes.length,0);
      await page.getByLabel('Decision reason').fill('Reviewed synthetic evidence');
      await approve.click();
      await page.getByText('Decision recorded.').waitFor();
      assert.deepEqual(writes,[{status:'approved',reason:'Reviewed synthetic evidence'}]);
    }
    await page.close();
  }
  console.log('Browser checks passed: student access denied, review reason required, and administrator decision submitted.');
} finally { await browser?.close(); await server.close(); }
