# Shows a Windows notification. Windows needs a known app as the sender, so it appears under "Windows PowerShell".
param([Parameter(Mandatory)][string]$Title, [Parameter(Mandatory)][string]$Text)
$ErrorActionPreference = 'Stop'
[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
$sender = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe'
$xml = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent('ToastText02')
$lines = $xml.GetElementsByTagName('text')
[void]$lines.Item(0).AppendChild($xml.CreateTextNode($Title))
[void]$lines.Item(1).AppendChild($xml.CreateTextNode($Text))
$toast = New-Object Windows.UI.Notifications.ToastNotification $xml
$toast.Group = 'deadlock-discoveries'
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($sender).Show($toast)
