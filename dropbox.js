// 显示 Dropbox 官方的选文件窗口，只把选中文件的编号、名称、大小和临时下载链接交给插件。
const APP_KEY = "g272d8f4m4pnb2n"; // 可以公开；只允许本网站使用
const extensionId = /^#([a-p]{32})$/.exec(location.hash)?.[1];
const message = document.getElementById("message"), again = document.getElementById("again");

function show(text, retry = true) {
  message.textContent = text;
  again.hidden = !retry;
}
function loadChooser() {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://www.dropbox.com/static/api/2/dropins.js";
    script.id = "dropboxjs";
    script.dataset.appKey = APP_KEY;
    script.addEventListener("load", resolve);
    script.addEventListener("error", () => reject(new Error("连不上 Dropbox，请检查网络后重试")));
    document.head.append(script);
  });
}
async function send(request) {
  try {
    const reply = await chrome.runtime.sendMessage(extensionId, request);
    if (reply?.error) show(reply.error);
  } catch (error) {
    show("没有连上插件，请刷新插件后重试：" + error.message);
  }
}
let loaded = null;
async function choose() {
  // 直接弹出 Dropbox 的窗口；Chrome 拦下时才显示按钮，点一下再打开。
  const slow = setTimeout(() => show("正在连接 Dropbox…", false), 6000);
  try {
    if (!extensionId || !globalThis.chrome?.runtime?.sendMessage) throw new Error("请从 Compare PDF Reader 插件里点“Dropbox”打开本页");
    await (loaded ||= loadChooser());
  } catch (error) {
    loaded = null;
    show(error.message);
    return;
  } finally { clearTimeout(slow); }
  show("", false);
  try {
    Dropbox.choose({ linkType: "direct", multiselect: false, extensions: [".pdf"],
      success: ([file]) => void send({ type: "dropbox-picked", file: { id: file.id, name: file.name, size: file.bytes, link: file.link } }),
      cancel: () => void send({ type: "dropbox-cancelled" }) });
  } catch {
    again.textContent = "从 Dropbox 选择 PDF";
    show("");
  }
}
again.addEventListener("click", () => void choose());
void choose();
