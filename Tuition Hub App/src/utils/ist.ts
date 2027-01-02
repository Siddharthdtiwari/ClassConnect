// Dates for the centre are always Indian time, whatever timezone the phone is set to.
export const istDay = (d: Date | string | number = Date.now()) => new Date(new Date(d).getTime() + 19800000).toISOString().slice(0, 10);
export const todayIST = () => istDay();
