// Run from the pinned Admin Web checkout with the Webmail checkout as argument.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const ts = require(process.cwd() + '/node_modules/typescript');
const ctx = { Grommunio: {plugins:{maps:{}}}, Ext:{namespace(){},reg(){},extend:(_,p)=>p} };
vm.runInNewContext(fs.readFileSync(process.argv[2]+'/plugins/maps/js/MapsTab.js','utf8'),ctx);
const webmail = ctx.Grommunio.plugins.maps.MapsTab;
let requests = [], streetValue;
const jsx = (type, props) => {
  if (props.label === 'Address') streetValue = props.value;
  if (typeof type === 'function') type(props);
};
const mocks = {
  'react/jsx-runtime': {jsx, jsxs:jsx},
  react: {useCallback:f=>f, useState:x=>[x,()=>{}], useEffect:f=>f()},
  lodash: {throttle:f=>f},
  'tss-react/mui': {makeStyles:()=>()=>()=>({classes:{}})},
  'react-i18next': {useTranslation:()=>({t:x=>x})},
  '../../res/world.json': {__esModule:true, default:[]}
};
for (const name of ['Map','User']) {
  const code = ts.transpileModule(fs.readFileSync('src/components/user/'+name+'.tsx','utf8'), {
    compilerOptions:{jsx:ts.JsxEmit.ReactJSX, module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022}
  }).outputText;
  const exports = {__esModule:true};
  vm.runInNewContext(code, {exports, require:k=>mocks[k]||{},fetch:async url=>{
    requests.push(new URL(url).searchParams.get('q'));
    return {json:async()=>[]};
  }});
  mocks['./'+name] = exports;
}
const cases = [
  ['Canada','PO Box 19\r\n 123 Township Road 512 ','123 Township Road 512'],
  ['Canada','Apt 3\nP.O. Box # 12A\n10 Main St','Apt 3, 10 Main St'],
  ['Canada','P O Box 3\nPost Office Box 7',null],
  ['Canada',' PO Box 42 ',null],
  ['Canada','10 Main St','10 Main St'],
  ['Canada','PO Box 7, 10 Main St','PO Box 7, 10 Main St'],
  ['Canada','PO Box 5 STN A','PO Box 5 STN A'],
  ['CA','PO Box 42','PO Box 42'],
  ['Australia','PO Box 7\n12 Main St','PO Box 7\n12 Main St'],
  ['United States','PO Box 9','PO Box 9'],
  ['Deutschland','Hauptstraße 12','Hauptstraße 12']
];
for (const [country,streetaddress,physical] of cases) {
  const locality = country === 'Canada' ? 'Olds' : 'Town';
  const properties = Object.freeze({country,streetaddress,locality});
  const full = streetaddress+' '+locality+' '+country;
  const expected = physical === null ? '' : physical+' '+locality+' '+country;
  requests = []; streetValue = null;
  mocks['./User'].default({user:{properties},handlePropertyChange:()=>()=>{}});
  assert.equal(streetValue,streetaddress);
  assert.deepEqual(requests, expected ? [expected] : []);
  assert.equal(webmail.mapQuery(full, streetaddress, locality, country),expected);
}
console.log(cases.length,'source, fetch and Webmail parity cases passed');

// Execute the actual compiled functions. The extraction deliberately fails on a changed bundle shape.
const dir = process.argv[3]+'/static/';
const chunk = fs.readdirSync(dir).find(f=>/^Contact-[^.]+\.js$/.test(f));
const js = fs.readFileSync(dir+chunk,'utf8');
const map = js.slice(js.indexOf('function fe({address:'),js.indexOf('var pe=h()',js.indexOf('function fe({address:')));
const user = js.slice(js.indexOf(',me=e=>{let{classes:t}=pe()')+1,js.indexOf(',he=h()',js.indexOf(',me=e=>{let{classes:t}=pe()')));
assert(map.includes('nominatim.openstreetmap.org') && user.includes('Canada'));
const styles = ()=>({classes:{}});
const run = vm.runInNewContext(map+';const '+user+';me',{
  f:()=>({t:x=>x}), pe:styles,de:styles,v:mocks['react/jsx-runtime'],y:mocks.react,ue:mocks.lodash,
  te:[],m:0,d:0,o:0,a:0,g:0,i:0,u:0,l:0,s:0,ee:0,
  fetch:async url=>{requests.push(new URL(url).searchParams.get('q'));return {json:async()=>[]};}
});
for (const [country,streetaddress,physical] of cases) {
  const locality = country === 'Canada' ? 'Olds' : 'Town';
  requests=[]; streetValue=null;
  run({user:{properties:Object.freeze({country,streetaddress,locality})},handlePropertyChange:()=>()=>{}});
  assert.equal(streetValue,streetaddress);
  assert.deepEqual(requests,physical===null?[]:[physical+' '+locality+' '+country]);
}
console.log(cases.length,'production cases passed in',chunk);
