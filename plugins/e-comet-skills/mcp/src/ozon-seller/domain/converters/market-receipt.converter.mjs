const formatNumber = new Intl.NumberFormat('ru-RU');
const formatDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const rejectionReasons = new Map([
    ['unsupported_filter', 'В отчёте применены неподдерживаемые фильтры. Выберите отчёт без фильтров или только с фильтром по категориям.'],
    ['unsupported_window', 'Выберите отчёт «Товары на Ozon» за 7 дней.'],
    ['generation_date_out_of_range', 'Дата выгрузки отчёта должна быть в пределах последних трёх лет и не позже сегодняшнего дня.'],
    ['too_many_products', 'Выберите отчёт, в котором не больше 1 000 товаров.'],
    ['invalid_workbook', 'Файл повреждён или имеет неподходящий формат. Выберите оригинальный XLSX из Ozon Seller.'],
    ['unrecognized_report', 'Выберите оригинальный XLSX «Товары на Ozon» с вкладки Ozon в кабинете продавца.'],
    ['unrecognized_header', 'В файле отсутствуют ожидаемые заголовки отчёта «Товары на Ozon».'],
    ['no_usable_products', 'В отчёте не удалось распознать ни одной строки с товаром.'],
]);
const reportDate = (value) => {
    if (typeof value !== 'string')
        return '';
    const date = new Date(value + 'T00:00:00.000Z');
    return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value + 'T') ? ' за ' + formatDate.format(date) : '';
};
// The transport has already validated the receipt. The message exposes counts, not workbook data.
export const marketReceiptMessage = (receipt) => {
    const issues = Array.isArray(receipt.issue_codes) ? receipt.issue_codes : [];
    if (receipt.status === 'rejected') {
        if (issues.includes('unrecognized_workbook_metadata'))
            return 'Не удалось обработать отчёт. Обнаружен новый формат файла Ozon. Данные не загружены. Файл сохранён для проверки. Повторная загрузка пока не требуется.';
        if (issues.includes('unsafe_workbook'))
            return 'Файл содержит неподдерживаемые или небезопасные элементы. Данные не загружены.';
        const reasons = Array.from(rejectionReasons, ([code, reason]) => (issues.includes(code) ? reason : '')).filter(Boolean);
        return ['Не удалось обработать отчёт «Товары на Ozon». Данные не загружены.', ...reasons].join(' ');
    }
    const count = (value) => (typeof value === 'number' ? formatNumber.format(value) : '—');
    const partial = receipt.status === 'partial' ? ' частично' : '';
    const title = 'Отчёт «Товары на Ozon»' + reportDate(receipt.generation_date) + ' загружен в e-Comet' + partial + '.';
    const rows = 'Загружено товаров — ' + count(receipt.rows_accepted) + ' из ' + count(receipt.rows_seen) + '.';
    const columns = 'Распознано столбцов — ' + count(receipt.recognized_fields) + ' из ' + count(receipt.expected_fields) + '.';
    const window = receipt.window_days === 7 ? 'Период отчёта — 7 дней.' : '';
    const skipped = partial || receipt.rows_redundant
        ? 'Пропущено строк — ' + count(receipt.rows_skipped) + '. Повторяющихся строк в файле — ' + count(receipt.rows_redundant) + '.'
        : '';
    const unknownColumns = Array.isArray(receipt.unknown_columns) && receipt.unknown_columns.length
        ? 'Нераспознанных столбцов — ' + count(receipt.unknown_columns.length) + '.'
        : '';
    return [title, rows, columns, window, skipped, unknownColumns].filter(Boolean).join(' ');
};
