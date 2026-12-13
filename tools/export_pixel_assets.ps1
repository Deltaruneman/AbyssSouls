param(
  [Parameter(Mandatory=$true)][string]$SourceRoot
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$projectRoot = Split-Path -Parent $PSScriptRoot
$pixelRoot = Join-Path $projectRoot 'assets/images/pixel'
$manifest = Get-Content -LiteralPath (Join-Path $pixelRoot 'manifest.json') -Raw | ConvertFrom-Json
foreach ($entry in $manifest.assets) {
  $sourceFile = Join-Path $SourceRoot $entry.generationFile
  if (!(Test-Path -LiteralPath $sourceFile)) { throw "Missing generated image: $sourceFile" }
  $outputFile = Join-Path $projectRoot $entry.path
  [System.IO.Directory]::CreateDirectory((Split-Path -Parent $outputFile)) | Out-Null
  $source = [System.Drawing.Bitmap]::new($sourceFile)
  $sprite = [System.Drawing.Bitmap]::new(16,16,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $palette = @($entry.palette | ForEach-Object { [System.Drawing.ColorTranslator]::FromHtml($_) })
  try {
    for ($y=0; $y -lt 16; $y++) { for ($x=0; $x -lt 16; $x++) {
      # Sample the center of each logical pixel; never interpolate across edges.
      $color = $source.GetPixel([int][Math]::Floor(($x+.5)*$source.Width/16),[int][Math]::Floor(($y+.5)*$source.Height/16))
      if ($color.A -lt 128) { $sprite.SetPixel($x,$y,[System.Drawing.Color]::Transparent); continue }
      $best = $palette[0]; $distance = [double]::PositiveInfinity
      foreach ($candidate in $palette) {
        $d = [Math]::Pow($color.R-$candidate.R,2)+[Math]::Pow($color.G-$candidate.G,2)+[Math]::Pow($color.B-$candidate.B,2)
        if ($d -lt $distance) { $distance=$d; $best=$candidate }
      }
      $sprite.SetPixel($x,$y,$best)
    }}
    $sprite.Save($outputFile,[System.Drawing.Imaging.ImageFormat]::Png)
  } finally { $source.Dispose(); $sprite.Dispose() }
}
# A 4x4 atlas and a nearest-neighbor preview, made from the exact exported PNGs.
$atlas = [System.Drawing.Bitmap]::new(64,64,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$preview = [System.Drawing.Bitmap]::new(512,512,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
try {
  for ($i=0; $i -lt $manifest.assets.Count; $i++) {
    $sprite = [System.Drawing.Bitmap]::new((Join-Path $projectRoot $manifest.assets[$i].path))
    try {
      for ($y=0; $y -lt 16; $y++) { for ($x=0; $x -lt 16; $x++) {
        $ax=($i%4)*16+$x; $ay=[int][Math]::Floor($i/4)*16+$y; $color=$sprite.GetPixel($x,$y)
        $atlas.SetPixel($ax,$ay,$color)
        for ($dy=0; $dy -lt 8; $dy++) { for ($dx=0; $dx -lt 8; $dx++) { $preview.SetPixel($ax*8+$dx,$ay*8+$dy,$color) } }
      }}
    } finally { $sprite.Dispose() }
  }
  $atlas.Save((Join-Path $pixelRoot 'atlas.png'),[System.Drawing.Imaging.ImageFormat]::Png)
  $preview.Save((Join-Path $pixelRoot 'preview.png'),[System.Drawing.Imaging.ImageFormat]::Png)
} finally { $atlas.Dispose(); $preview.Dispose() }
Write-Output ('Exported '+$manifest.assets.Count+' transparent 16x16 icons, atlas and preview.')
