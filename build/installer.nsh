; 交互安装结束时的说明。静默 /S 跳过提示。
; 不写入 HKCU/HKLM 下 Google\Chrome\Extensions 或 Microsoft\Edge\Extensions，
; 也不使用 ExtensionInstallForcelist / 组策略。2026 年 Chrome 在 Windows 上
; 不再接受未上架网上应用店的本地 CRX 外部安装。卸载时同样不改用户的其他扩展。
!macro customInstall
  IfSilent +2
  MessageBox MB_OK "配套扩展还没有上架 Chrome 网上应用店或 Microsoft Edge 扩展商店，安装程序不能通过注册表或企业策略替你静默装进浏览器，也不会改浏览器配置，不会替你安装或改动浏览器扩展。$\r$\n$\r$\n首次启动 TraceHub 时，会提示你开启实时页签权限。也可以使用「帮我准备扩展安装」：应用会复制扩展路径、打开扩展文件夹，并打开官方扩展管理页。你需要打开开发者模式，选择「加载已解压的扩展程序」，再选中该目录，然后粘贴配对令牌。这还不是自动装好。$\r$\n$\r$\n扩展目录在：$INSTDIR\resources\extension$\r$\n$\r$\n不装扩展也可以用浏览历史和「从会话文件读取页签」。也可以用「关闭浏览器并记录」在关机前先保存页签并整理最近历史；未配对时不能精确关闭页签。"
  IfSilent +2
  ExecShell "open" "$INSTDIR\resources\extension"
!macroend

!macro customUninstall
  ; 本安装程序从未写入 Chrome / Edge 的外部扩展注册表，也未使用强制安装策略。
  ; 不要删除用户的其他扩展。若用户曾「加载已解压的扩展」，需自行到浏览器扩展页移除。
  IfSilent +2
  MessageBox MB_OK "已卸载 TraceHub。安装程序没有向 Chrome / Edge 写入外部扩展注册表。若你曾在浏览器里加载过「拾迹 TraceHub 页签快照」，请到 chrome://extensions 或 edge://extensions 手动移除。"
!macroend
