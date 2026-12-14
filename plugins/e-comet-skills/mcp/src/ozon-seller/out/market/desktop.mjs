import { execFile } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open } from 'node:fs/promises';
import { basename, isAbsolute, win32 } from 'node:path';
import { MAX_MARKET_WORKBOOK_BYTES } from '../../domain/constants/limits.const.mjs';
import { assertXlsxPackage } from '../../../storage/writers/xlsx.mjs';
const TITLE = 'e-Comet — Товары на Ozon';
const PICK = 'Выберите отчёт «Товары на Ozon» за 7 дней для загрузки';
const LABEL = 'ECOMET_REPORT_PROMPT';
const limits = { timeout: 120_000, maxBuffer: 64 * 1024 };
// Zenity needs the picker title as an argument. Confirmation text, including the filename, stays on stdin.
const linuxDialog = (run, prompt, message) => new Promise((resolve, reject) => {
    const fail = () => reject(new Error('Dialog unavailable'));
    const args = message === undefined
        ? ['--file-selection', '--title=' + prompt, '--file-filter=XLSX | *.xlsx *.XLSX']
        : [
            '--text-info',
            '--title=' + TITLE,
            '--checkbox=Подтверждаю файл и аккаунт',
            '--ok-label=Загрузить',
            '--cancel-label=Отмена',
            '--width=520',
            '--height=300',
        ];
    let sent = false;
    const child = run('/usr/bin/zenity', args, limits, (error, stdout, stderr) => {
        if (error?.code === 1 && !/(?:cannot|failed to) open display/iu.test(stderr))
            return resolve('');
        if (error)
            return fail();
        if (message === undefined)
            return resolve(stdout.replace(/\n$/u, ''));
        if (!sent)
            return fail();
        resolve('yes');
    });
    if (message !== undefined) {
        if (!child.stdin)
            return fail();
        child.stdin.on('error', fail);
        child.stdin.once('finish', () => {
            sent = true;
        });
        child.stdin.end(message, 'utf8');
    }
});
// Only fixed programs and scripts. Neither the workbook name nor the account becomes executable text.
export const desktopDialog = (platform, run = execFile) => async (message, account) => {
    const prompt = message ?? (account === undefined ? 'e-Comet — ' + PICK : 'Аккаунт e-Comet №' + account + ' — ' + PICK);
    if (platform === 'linux')
        return linuxDialog(run, prompt, message);
    const confirming = message !== undefined;
    const invoke = async (file, args) => new Promise((resolve, reject) => {
        run(file, args, { ...limits, windowsHide: true, env: { ...process.env, [LABEL]: prompt } }, (error, stdout) => {
            if (error)
                reject(new Error('Dialog unavailable'));
            else
                resolve(stdout.replace(/\r?\n$/u, ''));
        });
    });
    if (platform === 'win32') {
        const script = [
            "$ErrorActionPreference='Stop'",
            'Add-Type -AssemblyName System.Windows.Forms',
            '[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)',
            confirming
                ? 'if ([Windows.Forms.MessageBox]::Show($env:ECOMET_REPORT_PROMPT,"e-Comet","YesNo","Question","Button2") -eq "Yes") { "yes" }'
                : '$d=[Windows.Forms.OpenFileDialog]::new(); $d.Title=$env:ECOMET_REPORT_PROMPT; $d.Filter="XLSX|*.xlsx"; if ($d.ShowDialog() -eq "OK") { $d.FileName }',
        ].join('; ');
        return invoke(win32.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), [
            '-NoProfile',
            '-NonInteractive',
            '-STA',
            '-Command',
            script,
        ]);
    }
    if (platform === 'darwin') {
        const action = confirming
            ? 'display dialog msg with title "' +
                TITLE +
                '" buttons {"Отмена","Загрузить"} default button 1 cancel button 1\nreturn "yes"'
            : 'return POSIX path of (choose file with prompt msg of type {"org.openxmlformats.spreadsheetml.sheet", "xlsx"})';
        return invoke('/usr/bin/osascript', [
            '-e',
            'set msg to system attribute "' + LABEL + '"\ntry\n' + action + '\non error number -128\nreturn ""\nend try',
        ]);
    }
    throw new Error('Dialog unavailable');
};
const dialog = desktopDialog(process.platform);
export const confirmWorkbook = (name, account, expectedAccount) => dialog('Загрузить отчёт в аккаунт e-Comet №' +
    account +
    '?' +
    (expectedAccount === undefined ? '' : '\nОжидался аккаунт №' + expectedAccount + '.') +
    '\nДанные станут доступны пользователям этого аккаунта с доступом к аналитике даже при подключении «Только чтение».\n\nФайл: ' +
    name).then((value) => value === 'yes');
export const readWorkbook = async (path) => {
    if (!isAbsolute(path) || !/\.xlsx$/iu.test(path) || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(path))
        return 'invalid';
    if (process.platform === 'win32' && !/^[a-z]:\\[^:]+$/iu.test(path))
        return 'invalid';
    try {
        const original = await lstat(path);
        if (!original.isFile() || original.size < 1 || original.size > MAX_MARKET_WORKBOOK_BYTES)
            return 'invalid';
        const handle = await open(path, constants.O_RDONLY | (process.platform === 'win32' ? 0 : constants.O_NOFOLLOW | constants.O_NONBLOCK));
        try {
            const info = await handle.stat();
            if (!info.isFile() || info.dev !== original.dev || info.ino !== original.ino || info.size !== original.size)
                return 'invalid';
            const bytes = Buffer.alloc(info.size);
            let offset = 0;
            while (offset < bytes.length) {
                const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset);
                if (!bytesRead)
                    return 'invalid';
                offset += bytesRead;
            }
            const after = await handle.stat();
            if (after.size !== info.size || after.mtimeMs !== info.mtimeMs)
                return 'invalid';
            assertXlsxPackage(bytes, { maxFileBytes: MAX_MARKET_WORKBOOK_BYTES });
            return {
                name: basename(path),
                bytes,
                sha256: createHash('sha256').update(bytes).digest('hex'),
            };
        }
        finally {
            await handle.close();
        }
    }
    catch {
        return 'invalid';
    }
};
export const makeSelection = (workbook) => {
    const verifier = randomBytes(32).toString('base64url');
    return { ...workbook, verifier, challenge: createHash('sha256').update(verifier).digest('hex') };
};
export const pickWorkbook = async (choose = () => dialog()) => {
    const path = await choose();
    if (!path)
        return 'cancelled';
    const workbook = await readWorkbook(path);
    return workbook === 'invalid' ? workbook : makeSelection(workbook);
};
export const pickWorkbookForAccount = (account) => pickWorkbook(() => dialog(undefined, account));
