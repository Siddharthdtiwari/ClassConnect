// The centre runs on Indian time, but servers (Vercel) run on UTC. For "what day / month is it for the centre?"
// questions (fee due on the 10th, current academic month) use istNow(): a normal Date whose calendar getters
// (getDate, getMonth, getFullYear, getDay, getHours) answer in IST whatever the server's own time zone is.
const SHIFT = 5.5 * 60 * 60 * 1000;
class ISTDate extends Date {
  _p() { return new Date(this.getTime() + SHIFT); }
  getFullYear() { return this._p().getUTCFullYear(); }
  getMonth() { return this._p().getUTCMonth(); }
  getDate() { return this._p().getUTCDate(); }
  getDay() { return this._p().getUTCDay(); }
  getHours() { return this._p().getUTCHours(); }
}
const istNow = () => new ISTDate();
module.exports = { istNow, ISTDate };
