// The extension delivers the newest window first. Inside each verified window dates already ascend.
// A gap spans window boundaries, but never includes dates the extension did not read.
export const trendTable = (blocks) => {
    const rows = [];
    const noData = [];
    let gap;
    for (const block of [...blocks].reverse()) {
        for (const { date, market, seller } of block.points) {
            if (market === null || market === 0) {
                if (gap)
                    gap.dateTo = date;
                else {
                    gap = { dateFrom: date, dateTo: date };
                    noData.push(gap);
                }
            }
            else {
                gap = undefined;
                rows.push([date, market, seller]);
            }
        }
    }
    return { currency: 'RUB', timezone: 'Europe/Moscow', columns: ['date', 'category_amount', 'seller_amount'], rows, noData };
};
