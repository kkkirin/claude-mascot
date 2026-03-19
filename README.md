# Claude Mascot

Claude Codeの画面隅にキャラクターを常駐させて、VOICEVOXで喋らせるデスクトップマスコットです。

![demo](docs/demo.gif)

## 機能

- 画面隅に常時最前面でキャラクター表示
- 呼吸アニメーション（待機中のゆっくり上下）
- 自動瞬き（ランダム間隔）
- VOICEVOX連動の口パク
- ドラッグで位置移動
- 右クリックでサイズ変更（50%〜150%）
- 複数のClaude Codeウィンドウから共有（1体のみ起動）

## 必要なもの

- [Node.js](https://nodejs.org/) v18以上
- [VOICEVOX](https://voicevox.hiroshiba.jp/) (起動しておく)
- [Claude Code](https://docs.anthropic.com/en/docs/claude-code)

## セットアップ

```bash
git clone https://github.com/YOUR_USERNAME/claude-mascot.git
cd claude-mascot
npm run setup
```

## Claude Codeに登録

`~/.claude/settings.json` の `mcpServers` に追加：

```json
{
  "mcpServers": {
    "mascot": {
      "command": "node",
      "args": ["/path/to/claude-mascot/mcp-server/index.js"]
    }
  }
}
```

Claude Codeを起動すると、マスコットが自動で画面に表示されます。

## CLAUDE.mdに追加（任意）

キャラに喋らせたい場合、CLAUDE.mdに以下を追加：

```markdown
## VOICEVOX 音声通知

VOICEVOXが起動中の場合、MCPツール `mascot_speak` を使って以下のタイミングで音声報告すること:

- 命令を受け取ったとき
- 作業の中間報告
- 完了時
- エラー発生時

ルール:
- speaker=14（お好みの話者ID）、speedScale=1.0
- 1回100文字以内で簡潔に
```

## キャラクターのカスタマイズ

`mascot-app/assets/` 内の画像を差し替えてください。

### 必要な画像（すべて同じキャンバスサイズの透過PNG）

| ファイル名 | 内容 |
|-----------|------|
| `body.png` | 胴体（首から下） |
| `head.png` | 頭+髪+目(開き)+口(閉じ)のデフォルト顔 |
| `eye_close.png` | 閉じ目のみ（瞬き用、headの目の上に重なる） |
| `mouth_open.png` | 開き口のみ（口パク用、headの口の上に重なる） |

推奨サイズ: 476x612px（キャンバス統一）

## 手動起動

```bash
# マスコットだけ起動
npm run mascot

# MCPサーバーだけ起動
npm run mcp
```

## API

マスコットはローカルHTTPサーバー（port 18920）で口パクを制御できます：

```bash
# 口パク開始（duration: ミリ秒）
curl -X POST http://127.0.0.1:18920/speak \
  -H "Content-Type: application/json" \
  -d '{"duration": 3000}'

# 口パク停止
curl -X POST http://127.0.0.1:18920/stop
```

## ライセンス

MIT
