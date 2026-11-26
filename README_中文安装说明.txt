Easycraft Marine Weather v2.0 — 使用与安装说明
=================================================

重要：这是在线 PWA 项目，不是原生 iOS/Android 安装包（不是 IPA/APK）。
ZIP 解压后需要先发布到 HTTPS 网站，手机才能“添加到主屏幕”。
天气预报需要互联网连接。缓存只保存 App 页面文件，不缓存海况预报。

默认监测位置
------------
1. Batemans Bay：-35.7600, 150.2500（暂定代表坐标）
2. Tollgate Island：-35.7500, 150.2700（暂定代表坐标）
3. Batemans Bay FAD：-35.833333, 150.377167（用户提供坐标）

注意：前两个位置是近似参考坐标，发布前建议用你的准确钓点坐标替换 app.js 中 SPOTS 的 lat/lon。

部署到 GitHub Pages（免费）
-------------------------
1. 在电脑浏览器打开 https://github.com/ 并登录/注册。
2. 创建一个新 repository，名称例如 easycraft-marine-weather。
3. 将 ZIP 解压。进入解压后的文件夹。
4. 在 GitHub 仓库页面选择 Add file → Upload files。
5. 把文件夹里的所有文件（index.html、app.js、styles.css、manifest.webmanifest、sw.js、两个 PNG 图标和说明文件）拖进去。
6. 点击 Commit changes。
7. 打开仓库 Settings → Pages。
8. 在 Build and deployment 下，Source 选择 Deploy from a branch。
9. Branch 选择 main，文件夹选择 /(root)，点击 Save。
10. 等待 GitHub Pages 发布完成，页面会显示网站地址，通常为：
    https://你的GitHub用户名.github.io/easycraft-marine-weather/

iPhone 安装
------------
1. 在 iPhone 上用 Safari 打开发布好的 HTTPS 网站。
2. 点击 Safari 的分享按钮（方框向上箭头）。
3. 选择“添加到主屏幕”（Add to Home Screen）。
4. 修改名称（可选），点击“添加”。
5. 回到主屏幕，点击 Easycraft Marine 图标启动。
提示：iPhone 请使用 Safari，不要使用微信/其他 App 内置浏览器。

Android 安装
------------
1. 用 Chrome 打开发布好的 HTTPS 网站。
2. 点击右上角 ⋮ 菜单。
3. 选择“安装应用”或“添加到主屏幕”。
4. 确认安装。

数据和安全说明
--------------
- 海洋数据来自 Open-Meteo Marine API；风速/阵风来自 Open-Meteo Forecast API。
- 页面默认每 30 分钟刷新，也可点右上角刷新。
- 当前风险分级只是辅助筛查，不是船舶适航判断。
- Open-Meteo 网格预报不等于 FAD 浮标实测；海岸、岛屿、河口局部风浪可能与模型差异明显。
- 出海前务必查看澳大利亚气象局 BOM 的最新海岸预报和海上警告：
  https://www.bom.gov.au/nsw/forecasts/batemans-coast.shtml
  https://www.bom.gov.au/marine/warnings/
- 请遵守 Open-Meteo 当期服务条款及署名要求，尤其是商业用途限制。

技术限制
--------
此版本不自动读取 BOM 警告，也不读取 FAD 实时浮标数据；BOM 官方页面以链接形式提供。
三个位置中的 Batemans Bay 与 Tollgate Island 坐标是暂定值，应在正式依赖前核实。
