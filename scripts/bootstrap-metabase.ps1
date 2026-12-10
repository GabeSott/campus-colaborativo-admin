param([string]$MetabaseUrl = 'http://localhost:3000')

$ErrorActionPreference = 'Stop'
$envPath = Join-Path (Split-Path $PSScriptRoot -Parent) '.env'
if (-not (Test-Path -LiteralPath $envPath)) { throw '.env is required' }
$settings = @{}
Get-Content -LiteralPath $envPath | ForEach-Object {
    if ($_ -match '^([^#=]+)=(.*)$') { $settings[$matches[1]] = $matches[2] }
}
if (-not $settings['METABASE_ADMIN_EMAIL']) { $settings['METABASE_ADMIN_EMAIL'] = $settings['ADMIN_INITIAL_EMAIL'] }
foreach ($key in 'METABASE_ADMIN_EMAIL', 'METABASE_ADMIN_PASSWORD') {
    if (-not $settings[$key]) { throw "$key is required in .env" }
}

function Set-EnvValue([string]$key, [string]$value) {
    $lines = [System.Collections.Generic.List[string]]::new()
    $found = $false
    foreach ($line in [IO.File]::ReadAllLines($envPath)) {
        if ($line -match ('^' + [regex]::Escape($key) + '=')) {
            $lines.Add("$key=$value")
            $found = $true
        } else { $lines.Add($line) }
    }
    if (-not $found) { $lines.Add("$key=$value") }
    [IO.File]::WriteAllLines($envPath, $lines, [Text.UTF8Encoding]::new($false))
    $settings[$key] = $value
}

function Invoke-Metabase([string]$method, [string]$path, $body = $null) {
    $args = @{ Uri = "$MetabaseUrl/api/$path"; Method = $method; Headers = $headers }
    if ($null -ne $body) {
        $args.ContentType = 'application/json'
        $args.Body = ConvertTo-Json -InputObject $body -Depth 20 -Compress
    }
    try { Invoke-RestMethod @args }
    catch { throw "Metabase $method $path failed: $($_.Exception.Message)" }
}

$login = @{ username = $settings['METABASE_ADMIN_EMAIL']; password = $settings['METABASE_ADMIN_PASSWORD'] } |
    ConvertTo-Json -Compress
$session = Invoke-RestMethod -Uri "$MetabaseUrl/api/session" -Method Post -ContentType 'application/json' -Body $login
$headers = @{ 'X-Metabase-Session' = $session.id }
$database = (Invoke-Metabase 'Get' 'database').data | Where-Object name -eq 'Campus Participativo' | Select-Object -First 1
if (-not $database) { throw 'Connect the Campus Participativo database first' }

$cardSpecs = @(
    @{ group='open'; name='CP | Abertas por situacao'; display='bar'; x='situation_name'; y='ocorrencias'; sql="SELECT situation_name, COUNT(*) AS ocorrencias FROM vw_analytics_occurrences WHERE status = 'OPEN' GROUP BY situation_name ORDER BY ocorrencias DESC"; tab=0; row=0; col=0; w=12; h=8 },
    @{ group='open'; name='CP | Abertas por local'; display='bar'; x='location_name'; y='ocorrencias'; sql="SELECT location_name, COUNT(*) AS ocorrencias FROM vw_analytics_occurrences WHERE status = 'OPEN' GROUP BY location_name ORDER BY ocorrencias DESC"; tab=0; row=0; col=12; w=12; h=8 },
    @{ group='open'; name='CP | Horario de registro das abertas'; display='line'; x='reported_hour'; y='ocorrencias'; sql="SELECT reported_hour, COUNT(*) AS ocorrencias FROM vw_analytics_occurrences WHERE status = 'OPEN' GROUP BY reported_hour ORDER BY reported_hour"; tab=0; row=8; col=0; w=24; h=7 },
    @{ group='open'; name='CP | Abertas por departamento'; display='bar'; x='department_acronym'; y='ocorrencias'; sql="SELECT department_acronym, COUNT(*) AS ocorrencias FROM vw_analytics_occurrences WHERE status = 'OPEN' GROUP BY department_acronym ORDER BY ocorrencias DESC"; tab=0; row=15; col=0; w=12; h=8 },
    @{ group='open'; name='CP | Abertas por turno'; display='bar'; x='shift'; y='ocorrencias'; sql="SELECT shift, COUNT(*) AS ocorrencias FROM vw_analytics_occurrences WHERE status = 'OPEN' GROUP BY shift ORDER BY ocorrencias DESC"; tab=0; row=15; col=12; w=12; h=8 },
    @{ group='resolved'; name='CP | Faixas de tempo de resolucao'; display='bar'; x='faixa'; y='resolvidas'; sql="SELECT CASE WHEN resolution_seconds < 3600 THEN 'Ate 1 h' WHEN resolution_seconds < 14400 THEN '1 a 4 h' WHEN resolution_seconds < 86400 THEN '4 a 24 h' WHEN resolution_seconds < 259200 THEN '1 a 3 dias' ELSE 'Mais de 3 dias' END AS faixa, COUNT(*) AS resolvidas FROM vw_analytics_occurrences WHERE status = 'RESOLVED' GROUP BY 1 ORDER BY MIN(resolution_seconds)"; tab=0; row=0; col=0; w=24; h=8 },
    @{ group='resolved'; name='CP | Tempo medio por situacao'; display='bar'; x='situation_name'; y='horas'; sql="SELECT situation_name, ROUND(AVG(resolution_seconds) / 3600.0, 1) AS horas FROM vw_analytics_occurrences WHERE status = 'RESOLVED' GROUP BY situation_name ORDER BY horas DESC"; tab=0; row=8; col=0; w=12; h=8 },
    @{ group='resolved'; name='CP | Tempo medio por local'; display='bar'; x='location_name'; y='horas'; sql="SELECT location_name, ROUND(AVG(resolution_seconds) / 3600.0, 1) AS horas FROM vw_analytics_occurrences WHERE status = 'RESOLVED' GROUP BY location_name ORDER BY horas DESC"; tab=0; row=8; col=12; w=12; h=8 },
    @{ group='resolved'; name='CP | Tempo medio de resolucao por semana'; display='line'; x='semana'; y='horas'; sql="SELECT date_trunc('week', resolved_at AT TIME ZONE 'America/Manaus')::date AS semana, ROUND(AVG(resolution_seconds) / 3600.0, 1) AS horas FROM vw_analytics_occurrences WHERE status = 'RESOLVED' GROUP BY 1 ORDER BY 1"; tab=0; row=16; col=0; w=24; h=7 },
    @{ group='resolved'; name='CP | Resolvidas por semana'; display='line'; x='semana'; y='resolvidas'; sql="SELECT date_trunc('week', resolved_at AT TIME ZONE 'America/Manaus')::date AS semana, COUNT(*) AS resolvidas FROM vw_analytics_occurrences WHERE status = 'RESOLVED' GROUP BY 1 ORDER BY 1"; tab=0; row=23; col=0; w=24; h=7 }
)

$dashboard = $null
if ($settings['METABASE_DASHBOARD_ID']) {
    $dashboard = Invoke-Metabase 'Get' "dashboard/$($settings['METABASE_DASHBOARD_ID'])"
    if ($dashboard.name -ne 'Campus Participativo') { throw 'Configured dashboard ID belongs to another dashboard' }
} else {
    $dashboard = Invoke-Metabase 'Get' 'dashboard' | Where-Object { $_.name -eq 'Campus Participativo' } | Select-Object -First 1
}
if (-not $dashboard) { $dashboard = Invoke-Metabase 'Post' 'dashboard' @{ name='Campus Participativo' } }
$resolvedDashboard = $null
if ($settings['METABASE_RESOLVED_DASHBOARD_ID']) {
    $resolvedDashboard = Invoke-Metabase 'Get' "dashboard/$($settings['METABASE_RESOLVED_DASHBOARD_ID'])"
    if ($resolvedDashboard.name -ne 'Campus Participativo | Resolvidas') { throw 'Configured resolved dashboard ID belongs to another dashboard' }
} else {
    $resolvedDashboard = Invoke-Metabase 'Get' 'dashboard' | Where-Object { $_.name -eq 'Campus Participativo | Resolvidas' } | Select-Object -First 1
}
if (-not $resolvedDashboard) { $resolvedDashboard = Invoke-Metabase 'Post' 'dashboard' @{ name='Campus Participativo | Resolvidas' } }
$existingCards = Invoke-Metabase 'Get' 'card'
if ($existingCards.Count -eq 1 -and $existingCards[0] -is [array]) {
    $existingCards = $existingCards[0]
}
foreach ($spec in $cardSpecs) {
    $displayName = $spec.name -replace '^CP \| ', ''
    $card = $null
    $targetDashboard = if ($spec.group -eq 'resolved') { $resolvedDashboard } else { $dashboard }
    foreach ($dashcard in $targetDashboard.dashcards) {
        if ($dashcard.card.name -eq $displayName -or $dashcard.card.name -eq $spec.name) {
            $card = $dashcard.card
            break
        }
    }
    if (-not $card) {
        foreach ($candidate in $existingCards) {
            if ($candidate.name -eq $displayName -or $candidate.name -eq $spec.name) {
                $card = $candidate
                break
            }
        }
    }
    $statusLiteral = if ($spec.group -eq 'resolved') { 'RESOLVED' } else { 'OPEN' }
    $periodColumn = if ($spec.group -eq 'resolved') { 'resolved_at' } else { 'reported_at' }
    $baseWhere = "WHERE status = '$statusLiteral'"
    $periodWhere = "$baseWhere AND ({{days}} = 0 OR $periodColumn >= now() - ({{days}} * interval '1 day'))"
    $query = $spec.sql.Replace($baseWhere, $periodWhere)
    if ($query -eq $spec.sql) { throw "Status filter missing from $($spec.name)" }
    $templateTags = @{ days = @{ id='89bc04f6-5e2e-45b1-b298-9210b347be5d'; name='days'; 'display-name'='Dias'; type='number' } }
    $payload = @{
        name = $displayName; type = 'question'; display = $spec.display
        visualization_settings = if ($spec.x) { @{ 'graph.dimensions' = @($spec.x); 'graph.metrics' = @($spec.y) } } else { @{} }
        dataset_query = @{ database = $database.id; type = 'native'; native = @{ query = $query; 'template-tags' = $templateTags } }
    }
    if ($card) { $null = Invoke-Metabase 'Put' "card/$($card.id)" $payload; $spec.id = $card.id }
    else { $card = Invoke-Metabase 'Post' 'card' $payload; $spec.id = $card.id }
}

$dashboardConfigs = @(
    @{ dashboard=$dashboard; name='Campus Participativo'; group='open'; tabs=@(@{ id=-1; name='Ocorrencias em aberto' }) },
    @{ dashboard=$resolvedDashboard; name='Campus Participativo | Resolvidas'; group='resolved'; tabs=@(@{ id=-1; name='Tempo de resolucao' }) }
)
foreach ($config in $dashboardConfigs) {
    $dashcards = @($cardSpecs | Where-Object group -eq $config.group | ForEach-Object {
        @{ id = -($_.id); card_id = $_.id; row = $_.row; col = $_.col; size_x = $_.w; size_y = $_.h; dashboard_tab_id = $config.tabs[$_.tab].id; parameter_mappings = @(@{ parameter_id='days'; card_id=$_.id; target=@('variable', @('template-tag', 'days')) }) }
    })
    $null = Invoke-Metabase 'Put' "dashboard/$($config.dashboard.id)" @{
        name=$config.name; tabs=$config.tabs; dashcards=$dashcards
        parameters=@(@{ id='days'; name='Período (dias)'; slug='days'; type='number/=' })
        enable_embedding=$true; embedding_params=@{ days='locked' }
    }
}
Set-EnvValue 'METABASE_DASHBOARD_ID' ([string]$dashboard.id)
Set-EnvValue 'METABASE_RESOLVED_DASHBOARD_ID' ([string]$resolvedDashboard.id)
if (-not $settings['METABASE_EMBEDDING_SECRET']) {
    $bytes = [byte[]]::new(32)
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    Set-EnvValue 'METABASE_EMBEDDING_SECRET' (-join ($bytes | ForEach-Object { $_.ToString('x2') }))
}
"Dashboards $($dashboard.id) and $($resolvedDashboard.id) configured with $($cardSpecs.Count) charts."
