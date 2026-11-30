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
    Invoke-RestMethod @args
}

$login = @{ username = $settings['METABASE_ADMIN_EMAIL']; password = $settings['METABASE_ADMIN_PASSWORD'] } |
    ConvertTo-Json -Compress
$session = Invoke-RestMethod -Uri "$MetabaseUrl/api/session" -Method Post -ContentType 'application/json' -Body $login
$headers = @{ 'X-Metabase-Session' = $session.id }
$database = (Invoke-Metabase 'Get' 'database').data | Where-Object name -eq 'Campus Participativo' | Select-Object -First 1
if (-not $database) { throw 'Connect the Campus Participativo database first' }

$cardSpecs = @(
    @{ name='CP | Total de ocorrencias'; display='scalar'; sql='SELECT COUNT(*) AS total FROM vw_analytics_occurrences'; tab=0; row=0; col=0; w=8; h=4 },
    @{ name='CP | Ocorrencias abertas'; display='scalar'; sql="SELECT COUNT(*) AS abertas FROM vw_analytics_occurrences WHERE status = 'OPEN'"; tab=0; row=0; col=8; w=8; h=4 },
    @{ name='CP | Ocorrencias resolvidas'; display='scalar'; sql="SELECT COUNT(*) AS resolvidas FROM vw_analytics_occurrences WHERE status = 'RESOLVED'"; tab=0; row=0; col=16; w=8; h=4 },
    @{ name='CP | Ocorrencias por situacao'; display='bar'; x='situation_name'; y='ocorrencias'; sql='SELECT situation_name, COUNT(*) AS ocorrencias FROM vw_analytics_occurrences GROUP BY situation_name ORDER BY ocorrencias DESC'; tab=0; row=4; col=0; w=12; h=8 },
    @{ name='CP | Ocorrencias por local'; display='bar'; x='location_name'; y='ocorrencias'; sql='SELECT location_name, COUNT(*) AS ocorrencias FROM vw_analytics_occurrences GROUP BY location_name ORDER BY ocorrencias DESC'; tab=0; row=4; col=12; w=12; h=8 },
    @{ name='CP | Ocorrencias por hora'; display='line'; x='reported_hour'; y='ocorrencias'; sql='SELECT reported_hour, COUNT(*) AS ocorrencias FROM vw_analytics_occurrences GROUP BY reported_hour ORDER BY reported_hour'; tab=0; row=12; col=0; w=24; h=7 },
    @{ name='CP | Detalhamento operacional'; display='table'; sql='SELECT occurrence_id, situation_name, category, location_name, department_name, shift, status, reported_at, resolved_at, confirmations, denials FROM vw_analytics_occurrences ORDER BY reported_at DESC LIMIT 500'; tab=1; row=0; col=0; w=24; h=12 },
    @{ name='CP | Ocorrencias por departamento'; display='bar'; x='department_acronym'; y='ocorrencias'; sql='SELECT department_acronym, COUNT(*) AS ocorrencias FROM vw_analytics_occurrences GROUP BY department_acronym ORDER BY ocorrencias DESC'; tab=1; row=12; col=0; w=12; h=8 },
    @{ name='CP | Ocorrencias por turno'; display='bar'; x='shift'; y='ocorrencias'; sql='SELECT shift, COUNT(*) AS ocorrencias FROM vw_analytics_occurrences GROUP BY shift ORDER BY ocorrencias DESC'; tab=1; row=12; col=12; w=12; h=8 },
    @{ name='CP | Tempo medio de resolucao (min)'; display='scalar'; sql="SELECT ROUND(AVG(resolution_seconds) / 60, 1) AS minutos FROM vw_analytics_occurrences WHERE status = 'RESOLVED'"; tab=2; row=0; col=0; w=8; h=4 },
    @{ name='CP | Confirmacoes'; display='scalar'; sql='SELECT COALESCE(SUM(confirmations), 0) AS confirmacoes FROM vw_analytics_occurrences'; tab=2; row=0; col=8; w=8; h=4 },
    @{ name='CP | Negativas'; display='scalar'; sql='SELECT COALESCE(SUM(denials), 0) AS negativas FROM vw_analytics_occurrences'; tab=2; row=0; col=16; w=8; h=4 },
    @{ name='CP | Resolvidas por situacao'; display='bar'; x='situation_name'; y='resolvidas'; sql="SELECT situation_name, COUNT(*) AS resolvidas FROM vw_analytics_occurrences WHERE status = 'RESOLVED' GROUP BY situation_name ORDER BY resolvidas DESC"; tab=2; row=4; col=0; w=12; h=8 },
    @{ name='CP | Tempo medio por situacao'; display='bar'; x='situation_name'; y='minutos'; sql="SELECT situation_name, ROUND(AVG(resolution_seconds) / 60, 1) AS minutos FROM vw_analytics_occurrences WHERE status = 'RESOLVED' GROUP BY situation_name ORDER BY minutos DESC"; tab=2; row=4; col=12; w=12; h=8 }
)

$existingCards = @(Invoke-Metabase 'Get' 'card')
foreach ($spec in $cardSpecs) {
    $card = $existingCards | Where-Object name -eq $spec.name | Select-Object -First 1
    $payload = @{
        name = $spec.name; type = 'question'; display = $spec.display
        visualization_settings = if ($spec.x) { @{ 'graph.dimensions' = @($spec.x); 'graph.metrics' = @($spec.y) } } else { @{} }
        dataset_query = @{ database = $database.id; type = 'native'; native = @{ query = $spec.sql; 'template-tags' = @{} } }
    }
    if ($card) { $null = Invoke-Metabase 'Put' "card/$($card.id)" $payload; $spec.id = $card.id }
    else { $card = Invoke-Metabase 'Post' 'card' $payload; $spec.id = $card.id }
}

$dashboard = $null
if ($settings['METABASE_DASHBOARD_ID']) {
    $dashboard = Invoke-Metabase 'Get' "dashboard/$($settings['METABASE_DASHBOARD_ID'])"
    if ($dashboard.name -ne 'Campus Participativo') { throw 'Configured dashboard ID belongs to another dashboard' }
} else {
    $dashboard = Invoke-Metabase 'Get' 'dashboard' | Where-Object { $_.name -eq 'Campus Participativo' } | Select-Object -First 1
}
if (-not $dashboard) { $dashboard = Invoke-Metabase 'Post' 'dashboard' @{ name='Campus Participativo' } }
$tabs = @(
    @{ id=-1; name='Visao geral' },
    @{ id=-2; name='Detalhamento operacional' },
    @{ id=-3; name='Efetividade da resolucao' }
)
$dashcards = @($cardSpecs | ForEach-Object {
    @{ id = -($_.id); card_id = $_.id; row = $_.row; col = $_.col; size_x = $_.w; size_y = $_.h; dashboard_tab_id = $tabs[$_.tab].id }
})
$null = Invoke-Metabase 'Put' "dashboard/$($dashboard.id)" @{
    name='Campus Participativo'; tabs=$tabs; dashcards=$dashcards
    enable_embedding=$true; embedding_params=@{}
}
Set-EnvValue 'METABASE_DASHBOARD_ID' ([string]$dashboard.id)
if (-not $settings['METABASE_EMBEDDING_SECRET']) {
    $bytes = [byte[]]::new(32)
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    Set-EnvValue 'METABASE_EMBEDDING_SECRET' (-join ($bytes | ForEach-Object { $_.ToString('x2') }))
}
"Dashboard $($dashboard.id) configured with $($cardSpecs.Count) charts across 3 tabs."
