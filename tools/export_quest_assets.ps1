param([Parameter(Mandatory=$true)][string]$SourceRoot)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$projectRoot=Split-Path -Parent $PSScriptRoot
$assetRoot=Join-Path $projectRoot 'assets/images/quests'
$manifest=Get-Content -LiteralPath (Join-Path $assetRoot 'manifest.json') -Raw | ConvertFrom-Json
$palette=@($manifest.palette | ForEach-Object { [System.Drawing.ColorTranslator]::FromHtml($_) })
$preview=[System.Drawing.Bitmap]::new(7*192,288,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
try {
  $index=0
  foreach($entry in $manifest.assets){
    $source=[System.Drawing.Bitmap]::new((Join-Path $SourceRoot $entry.generationFile))
    $sprite=[System.Drawing.Bitmap]::new($entry.width,$entry.height,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
      for($y=0;$y -lt $entry.height;$y++){for($x=0;$x -lt $entry.width;$x++){
        $color=$source.GetPixel([int][Math]::Floor(($x+.5)*$source.Width/$entry.width),[int][Math]::Floor(($y+.5)*$source.Height/$entry.height))
        if($color.A -lt 128){continue}
        $best=$palette[0];$distance=[double]::PositiveInfinity
        foreach($candidate in $palette){
          $d=[Math]::Pow($color.R-$candidate.R,2)+[Math]::Pow($color.G-$candidate.G,2)+[Math]::Pow($color.B-$candidate.B,2)
          if($d -lt $distance){$distance=$d;$best=$candidate}
        }
        $sprite.SetPixel($x,$y,$best)
        for($dy=0;$dy -lt 3;$dy++){for($dx=0;$dx -lt 3;$dx++){$preview.SetPixel($index*192+$x*3+$dx,$y*3+$dy,$best)}}
      }}
      $sprite.Save((Join-Path $projectRoot $entry.path),[System.Drawing.Imaging.ImageFormat]::Png)
    } finally {$source.Dispose();$sprite.Dispose()}
    $index++
  }
  $preview.Save((Join-Path $assetRoot 'preview.png'),[System.Drawing.Imaging.ImageFormat]::Png)
} finally {$preview.Dispose()}
Write-Output ('Exported '+$index+' pixel sprites with binary alpha and a shared 32-color palette.')
