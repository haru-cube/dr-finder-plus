# Editing DR finder Plus / 編集のしかた

This is for the owner and the collaborator invited to edit this repository.
このリポジトリの持ち主と、招待された共同編集者向けの説明です。

## English

Everything is in `src/`: `engine.js` (the search engine), `worker.js` (the background search), `controls.jsx` (settings, names, notes, small controls) and `App.jsx` (the page). You only need to change those files: on every push to `main`, GitHub Actions builds `app.js` and publishes the site.

1. Edit the files in `src/` (on GitHub with the pencil button, or on your computer).
2. Commit it to `main`, or to a branch and open a pull request into `main`. A pull request is built to check it but not published; merging it publishes the site.

To try a change on your computer:

```
npm install
npm run build
```

then open `index.html` in a browser.

Notes:

- The search engine runs in a Web Worker made from the source text of some functions (`__drEngine` in `engine.js`, `__coLib` in `controls.jsx`, `__drJob` and `__drWorkerMain` in `worker.js`). Keep each of them self-contained: they cannot use names from outside themselves.
- A name used in another file is exported from its own file and imported where it is used. A `let` that another file changes has a setter (`set__NAMES`, `set__HELP_CFG`, `set__LIM_PLUS` in `controls.jsx`).
- When you add, rename or change a setting or a trigger table, run `npm test`, so files and browsers from before still read. The rules are at the top of `settings.js`: a new setting needs a line in `SPEC` (`PSPEC` for the overall settings) and its default, a renamed one a line in `RENAMED`, a value that now means something else a step in `STEPS`. A setting without a line there is not kept.
- `app.js` in the repository is not used by the site once Pages is published by GitHub Actions; there is no need to commit it.

## 日本語

中身はすべて `src/` にあります。`engine.js`（探索のエンジン）、`worker.js`（裏で動く探索）、`controls.jsx`（設定・名前・説明・小さな部品）、`App.jsx`（画面）です。直すのはこれらのファイルだけで大丈夫です。`main` に変更が入るたびに、GitHub Actions が `app.js` を作ってサイトを公開します。

1. `src/` のファイルを直します（GitHub 上なら鉛筆のボタン、または自分のパソコンで）。
2. `main` にコミットします。または、ブランチにコミットして `main` への Pull request を作ります。Pull request はビルドが通るかだけ確かめ、公開はしません。マージすると公開されます。

自分のパソコンで試すときは `npm install` と `npm run build` のあと、`index.html` をブラウザで開きます。

注意:

- 探索のエンジンは、いくつかの関数（`engine.js` の `__drEngine`、`controls.jsx` の `__coLib`、`worker.js` の `__drJob` と `__drWorkerMain`）のソースの文字列から Web Worker を作って動かしています。これらの関数の中から、外の名前を使わないでください。
- ほかのファイルで使う名前は、そのファイルで export し、使う側で import します。ほかのファイルから値を変える `let` には、変える関数（`controls.jsx` の `set__NAMES`、`set__HELP_CFG`、`set__LIM_PLUS`）があります。
- 設定やトリガーの表を足したり、名前や中身を変えたりしたら、`npm test` を実行して、前のファイルや保存済みの設定が読めることを確かめてください。決まりは `settings.js` の先頭にあります。新しい設定は `SPEC`（全体設定は `PSPEC`）に1行と既定値、名前を変えたら `RENAMED` に1行、値の意味を変えたら `STEPS` に手順を足します。そこにない設定は保存されません。
- GitHub Actions で公開するようにした後は、リポジトリの `app.js` はサイトに使われません。コミットしなくて大丈夫です。
