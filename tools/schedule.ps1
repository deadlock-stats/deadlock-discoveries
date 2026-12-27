# Sets up a Windows task that refreshes data/ after a game update. It never commits or pushes.
# Runs as the current user, only while signed in, without a window and without admin rights.
param([switch]$Remove)
$ErrorActionPreference = 'Stop'
$name = 'deadlock-discoveries refresh'

if ($Remove) {
    Unregister-ScheduledTask -TaskName $name -Confirm:$false
    Write-Output "Removed the task '$name'."
    return
}

$root = Split-Path $PSScriptRoot
$node = (Get-Command node -CommandType Application | Select-Object -First 1).Source
$action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" `
    -Argument "--headless `"$node`" tools\refresh.mjs --auto" -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Hours 3)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 15)
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Force `
    -Description 'Refreshes the Deadlock data after a game update. Never commits or pushes.' | Out-Null
Write-Output "Task '$name' checks for a new game version every 3 hours. Log: $root\refresh.log"
