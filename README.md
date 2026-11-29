# Trion Arena

[![Deploy to GitHub Pages](https://github.com/TakasugiYusuke/trion-arena/actions/workflows/deploy.yml/badge.svg)](https://github.com/TakasugiYusuke/trion-arena/actions/workflows/deploy.yml)

TypeScript + Three.js で制作中の 3D 訓練アリーナ試作プロジェクト。

## リンク

- **プレイ（GitHub Pages）**: https://takasugiyusuke.github.io/trion-arena/
- **GitHub Actions（デプロイ状況）**: https://github.com/TakasugiYusuke/trion-arena/actions
- **Deploy ワークフロー**: https://github.com/TakasugiYusuke/trion-arena/actions/workflows/deploy.yml

## 基本操作

- **移動 / 視点**: `WASD` / マウス / `Space`（ジャンプ） / `左Shift`（ダッシュ）
- **ロックオン**: マウス中ボタン（敵を追尾・解除）
- **メイン攻撃**: 左クリック（弧月：`Q` で旋空 / スコーピオン：長押しで延長変形 / シューター：左クリックで生成・発射、ホイールで分割、`左Alt+ホイール` で配分 / 銃：長押し連射）
- **サブトリガー**: 右クリック長押し（シールド） / `E`（グラスホッパー）
- **一時停止 / 装備変更**: `Esc`

## ローカル開発・検証

```bash
npm ci
npm run dev
```

```bash
npm run typecheck
npm run build
node tests/enemy-combat.mjs
```

## ドキュメント

- [開発進捗（PROGRESS.md）](PROGRESS.md)
- [仕様・設計書（docs/）](docs/)
