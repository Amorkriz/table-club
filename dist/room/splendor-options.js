// The default applies to any computer without a seat-specific choice.
// Room seats are numbered from 1. The engine uses compact, zero-based indices.
const names = {
  easy: ['入门', 'Easy'], normal: ['标准', 'Normal'],
  hard: ['困难', 'Hard'], master: ['化境', 'Master']
}
export const levels = Object.freeze(Object.keys(names))
export const levelName = (t, level) => t(...names[level])
export const seatLevel = (settings, seat) => settings.difficulties?.[seat - 1] ?? settings.difficulty
export function defaultLevelField(t, selected='normal') {
  return `<fieldset class="gem-level">
    <legend>${t('电脑难度','Bot difficulty')}</legend>
    <div>${levels.map(level=>`<label><input type="radio" name="difficulty" value="${level}" ${level===selected?'checked':''}><span>${levelName(t,level)}</span></label>`).join('')}</div>
    <small>${t('化境由服务器推演，每步通常需要 5–10 秒。','Master thinks on the server, usually for 5–10 seconds per move.')}</small>
  </fieldset>`
}
