// 显示 Google 官方的选文件窗口，只把选中文件的编号、名称和大小交给插件。
// 临时令牌由插件提供，只留在这个页面的内存里。
const API_KEY = "AIzaSyBsxVz20DCxCKOtULAsid5KHY4OSiqNXtU"; // 公开的浏览器密钥，只允许本网站调用 Google Picker API
const APP_ID = "801722949297";
const extensionId = /^#([a-p]{32})$/.exec(location.hash)?.[1];
const message = document.getElementById("message"), again = document.getElementById("again");

function show(text, retry = true) {
  message.textContent = text;
  again.hidden = !retry;
}
async function ask(request) {
  if (!extensionId || !globalThis.chrome?.runtime?.sendMessage) throw new Error("请从 Compare PDF Reader 插件里点“Google Drive”打开本页");
  return await chrome.runtime.sendMessage(extensionId, request);
}
function loadPicker() {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error("连不上 Google，请检查网络后重试"));
    const script = document.createElement("script");
    script.src = "https://apis.google.com/js/api.js";
    script.addEventListener("load", () => gapi.load("picker", { callback: resolve, onerror: fail, timeout: 20000, ontimeout: fail }));
    script.addEventListener("error", fail);
    document.head.append(script);
  });
}
function onPick(data) {
  if (data.action === google.picker.Action.PICKED) {
    const [file] = data.docs;
    void ask({ type: "drive-picked", file: { id: file.id, name: file.name, size: Number(file.sizeBytes) || 0 } });
  }
  if (data.action === google.picker.Action.CANCEL) void ask({ type: "drive-cancelled" });
}
async function choose() {
  // 平时不显示任何文字，直接出现 Google 的窗口；网络很慢时才说明在等什么。
  const slow = setTimeout(() => show("正在连接 Google Drive…", false), 6000);
  try {
    const [reply] = await Promise.all([ask({ type: "drive-token" }), loadPicker()]);
    if (!reply?.token) throw new Error(reply?.error || "没有获得授权");
    const pdfs = () => new google.picker.DocsView(google.picker.ViewId.PDFS).setMode(google.picker.DocsViewMode.LIST);
    new google.picker.PickerBuilder()
      .setAppId(APP_ID).setDeveloperKey(API_KEY).setOAuthToken(reply.token).setLocale("zh-CN")
      .addView(pdfs().setIncludeFolders(true).setParent("root").setLabel("我的云端硬盘"))
      .addView(pdfs().setLabel("全部 PDF"))
      .addView(pdfs().setOwnedByMe(false).setLabel("与我共享"))
      .setCallback(onPick).build().setVisible(true);
    clearTimeout(slow);
    show("", false);
  } catch (error) {
    clearTimeout(slow);
    show(error.message);
  }
}
again.addEventListener("click", () => location.reload());
void choose();
