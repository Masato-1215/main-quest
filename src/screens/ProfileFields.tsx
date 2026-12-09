import { useRepository } from "../storage/RepositoryContext";
import { saveProfile, useProfile } from "../ui/profile";
import { W } from "../ui/words";

// アイデンティティ文と影のエンディングの入力欄。どちらも任意で、空のままでもよい。
// 入力欄から離れたときに保存する（決定ボタンを押し忘れても消えない）。

export function IdentityField() {
  const repo = useRepository();
  const profile = useProfile();
  return (
    <label className="profile-field">
      <span className="pixel field-label">{W.identity}（任意）</span>
      <span className="hint">「私は〜な人間だ」を1文で。拠点の主人公の近くに出ます。</span>
      <input
        key={profile?.identity ?? ""}
        defaultValue={profile?.identity ?? ""}
        maxLength={60}
        placeholder="例：私は、毎日少しずつでも作り続ける人間だ"
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (v !== (profile?.identity ?? "")) void saveProfile(repo, { identity: v || undefined });
        }}
      />
    </label>
  );
}

export function ShadowEndingField() {
  const repo = useRepository();
  const profile = useProfile();
  return (
    <label className="profile-field">
      <span className="pixel field-label shadow-label">{W.shadow}（任意）</span>
      <span className="hint">{W.shadowQuestion}</span>
      <textarea
        key={profile?.shadowEnding ?? ""}
        defaultValue={profile?.shadowEnding ?? ""}
        maxLength={200}
        rows={3}
        placeholder="例：同じ毎日をくり返し、書きたかった話は頭の中のまま"
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (v !== (profile?.shadowEnding ?? "")) void saveProfile(repo, { shadowEnding: v || undefined });
        }}
      />
      <span className="hint">地図のいちばん下と、月の振り返りでだけ見返せます。拠点には出ません。</span>
    </label>
  );
}
