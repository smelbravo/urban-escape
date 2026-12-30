const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/+$/, '') ?? '';
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  || import.meta.env.VITE_SUPABASE_ANON_KEY
  || '';
const tableUrl = supabaseUrl ? `${supabaseUrl}/rest/v1/urban_escape_runs` : '';

export class Leaderboard {
  get isConfigured() {
    return Boolean(supabaseUrl && supabaseKey);
  }

  async load(category) {
    this.requireConfiguration();
    if (!['time', 'cash'].includes(category)) throw new Error('Unknown leaderboard category');

    const order = category === 'time' ? 'chase_time' : 'cash';
    const query = new URLSearchParams({
      select: 'nickname,cash,chase_time,created_at',
      order: `${order}.desc,created_at.asc`,
      limit: '10'
    });
    const response = await fetch(`${tableUrl}?${query}`, {
      headers: { apikey: supabaseKey }
    });
    if (!response.ok) throw new Error(`Leaderboard request failed (${response.status}): ${await response.text()}`);
    return response.json();
  }

  async submit({ nickname, cash, chaseTime }) {
    this.requireConfiguration();
    const cleanNickname = nickname.trim();
    if (cleanNickname.length < 2 || cleanNickname.length > 16 || /[\u0000-\u001f\u007f]/.test(cleanNickname)) {
      throw new Error('Nickname must contain 2 to 16 visible characters');
    }
    if (!Number.isSafeInteger(cash) || cash < 0 || !Number.isSafeInteger(chaseTime) || chaseTime < 0) {
      throw new Error('Run score is invalid');
    }
    if (cash > 15000 * (Math.floor(chaseTime / 3) + 1)) {
      throw new Error('Run cash is too high for the escape time');
    }

    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/submit_urban_escape_run`, {
      method: 'POST',
      headers: {
        apikey: supabaseKey,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        p_nickname: cleanNickname,
        p_cash: cash,
        p_chase_time: chaseTime
      })
    });
    if (!response.ok) throw new Error(`Leaderboard submission failed (${response.status}): ${await response.text()}`);
  }

  requireConfiguration() {
    if (!this.isConfigured) throw new Error('Supabase leaderboard configuration is missing');
  }
}
