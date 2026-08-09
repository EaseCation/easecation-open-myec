import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { app } from './server';
import {
    createPublicTicketTemplates,
    formatMockStaffDisplayName,
    toMockTicketForAdmin,
    toMockTicketForPlayer,
} from './public-contract';

const fixtureTicket = {
    tid: 1001,
    advisor_uid: '2015',
    staff_alias: { '2015': 1 },
    is_key: true,
    related_report_warnings: [{ tid: 999 }],
    details: [
        {
            id: 1,
            action: 'R',
            operator: 'AUTH_UID_2015',
            displayTitle: 'Mock客服 #2015',
            content: 'Mock客服 #2015 刚刚对工单进行了回复',
            contentHtml: '<p>Mock客服 #2015 刚刚对工单进行了回复</p>',
            contentHtmlUser: '<p>Mock客服 #2015 刚刚对工单进行了回复</p>',
            isOfficial: true,
            ip: '127.0.0.1',
        },
        {
            id: 2,
            action: 'N',
            operator: 'AUTH_UID_2015',
            displayTitle: '内部备注',
            content: '只允许管理员查看',
        },
    ],
};

test('staff display names always use the true UID and can hide it for players', () => {
    assert.equal(formatMockStaffDisplayName('2015', 'Mock客服 #9999'), 'Mock客服 #2015');
    assert.equal(formatMockStaffDisplayName('2015', 'Mock客服 #9999', false), 'Mock客服');
});

test('player ticket payload hides staff identity and internal fields', () => {
    const ticket: any = toMockTicketForPlayer(fixtureTicket);
    assert.equal(ticket.advisor_uid, undefined);
    assert.equal(ticket.staff_alias, undefined);
    assert.equal(ticket.is_key, undefined);
    assert.equal(ticket.related_report_warnings, undefined);
    assert.equal(ticket.details.length, 1);
    assert.equal(ticket.details[0].operator, '');
    assert.equal(ticket.details[0].displayTitle, 'Mock客服');
    assert.doesNotMatch(JSON.stringify(ticket), /AUTH_UID_|#2015|127\.0\.0\.1/);
});

test('admin ticket payload keeps the true UID', () => {
    const ticket: any = toMockTicketForAdmin(fixtureTicket);
    assert.equal(ticket.advisor_uid, '2015');
    assert.equal(ticket.details[0].operator, 'AUTH_UID_2015');
    assert.equal(ticket.details[0].displayTitle, 'Mock客服 #2015');
});

test('public template library contains synthetic API-ready templates', () => {
    const templates = createPublicTicketTemplates();
    assert.ok(templates.length > 0);
    assert.ok(templates.every(template => template.id.startsWith('DEMO-')));
    assert.ok(templates.every(template => template.sourceMonth === null));
});

test('mock routes separate player/admin identities and serve the public template library', async t => {
    const server = app.listen(0);
    t.after(() => server.close());
    await new Promise<void>(resolve => server.once('listening', resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const playerTicket = await fetch(`${baseUrl}/ticket/detail?tid=1001`).then(response =>
        response.json()
    );
    assert.equal(playerTicket.advisor_uid, undefined);
    assert.doesNotMatch(JSON.stringify(playerTicket), /AUTH_UID_|#2015/);

    const adminTicket = await fetch(`${baseUrl}/ticket/detail?tid=1001`, {
        headers: { 'x-mock-viewer': 'admin' },
    }).then(response => response.json());
    assert.equal(String(adminTicket.advisor_uid), '2015');
    assert.match(JSON.stringify(adminTicket), /#2015/);

    const templates = await fetch(`${baseUrl}/ticket-quality/templates?pageSize=200`).then(
        response => response.json()
    );
    assert.equal(templates.EPF_code, 200);
    assert.ok(templates.templates.length > 0);
    assert.ok(templates.templates.every(template => template.id.startsWith('DEMO-')));

    const rejectedAlias = await fetch(`${baseUrl}/staff/alias`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: '客服昵称', number: '9999' }),
    });
    assert.equal(rejectedAlias.status, 400);

    const savedAlias = await fetch(`${baseUrl}/staff/alias`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: 1, name: '客服昵称 #9999' }),
    }).then(response => response.json());
    assert.equal(savedAlias.aliases[0].alias, '客服昵称 #2015');
});

test('mock CORS allows configured frontends and rejects unrelated origins', async t => {
    const server = app.listen(0);
    t.after(() => server.close());
    await new Promise<void>(resolve => server.once('listening', resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const allowed = await fetch(`${baseUrl}/healthz`, {
        headers: { origin: 'http://localhost:9101' },
    });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:9101');

    const rejected = await fetch(`${baseUrl}/healthz`, {
        headers: { origin: 'https://untrusted.example' },
    });
    assert.equal(rejected.status, 403);
    assert.equal(rejected.headers.get('access-control-allow-origin'), null);
});
