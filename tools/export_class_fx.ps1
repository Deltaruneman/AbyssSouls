param([Parameter(Mandatory=$true)][string]$SourceRoot)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$assets = Join-Path (Split-Path -Parent $PSScriptRoot) 'assets'
$out = Join-Path $assets 'vfx/classes'
$manifest = Get-Content -Raw -LiteralPath (Join-Path $out 'manifest.json') | ConvertFrom-Json
$icons = Get-Content -Raw -LiteralPath (Join-Path $assets 'images/pixel/manifest.json') | ConvertFrom-Json
$cell = 64
$preview = [Drawing.Bitmap]::new((6*$cell),($manifest.classes.Count*$cell))
try {
  $row = 0
  foreach ($entry in $manifest.classes) {
    $icon = $icons.assets | Where-Object { $_.id -eq $entry.id }
    $palette = ($icon.palette + $entry.extraPalette) | ForEach-Object { [Drawing.ColorTranslator]::FromHtml($_) }
    $src = [Drawing.Bitmap]::new((Join-Path $SourceRoot $entry.generationFile))
    $sheet = [Drawing.Bitmap]::new((3*$cell),(2*$cell))
    $g = [Drawing.Graphics]::FromImage($sheet)
    try {
      if ($src.Width -ne 1536 -or $src.Height -ne 1024) { throw "Unexpected sheet size for $($entry.id)" }
      # Preserve the aspect ratio, allowing for uneven gutters on the generated sheets.
      $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      for ($i=0; $i -lt 6; $i++) {
        $col = $i%3
        $lower = [int]($i -ge 3)
        $xs = if ($lower) { @(0,$entry.bottomX1,$entry.bottomX2,1536) } else { @(0,512,1024,1536) }
        $top = $lower*$entry.splitY
        $w = $xs[$col+1]-$xs[$col]
        $h = if ($lower) { 1024-$top } else { $entry.splitY }
        $scale = ($cell-2)/[Math]::Max($w,$h)
        $dx = $col*$cell
        $dy = $lower*$cell
        $dest = [Drawing.RectangleF]::new(($dx+($cell-$w*$scale)/2),($dy+($cell-$h*$scale)/2),($w*$scale),($h*$scale))
        $g.DrawImage($src,$dest,[Drawing.RectangleF]::new($xs[$col],$top,$w,$h),[Drawing.GraphicsUnit]::Pixel)
      }
      # Snap to the corresponding class icon palette plus spell highlights.
      for ($y=0; $y -lt $sheet.Height; $y++) {
        for ($x=0; $x -lt $sheet.Width; $x++) {
          $p = $sheet.GetPixel($x,$y)
          $best = [Drawing.Color]::Transparent
          if ($p.A -ge 100) {
            $min = [double]::PositiveInfinity
            foreach ($c in $palette) {
              $r=$p.R-$c.R; $green=$p.G-$c.G; $b=$p.B-$c.B
              $d=$r*$r+$green*$green+$b*$b
              if ($d -lt $min) { $best=$c; $min=$d }
            }
          }
          $sheet.SetPixel($x,$y,$best)
          $preview.SetPixel(($x+3*$cell*[int]($y -ge $cell)),($row*$cell+$y%$cell),$best)
        }
      }
      $sheet.Save((Join-Path $out ($entry.id+'.png')),[Drawing.Imaging.ImageFormat]::Png)
      $row++
    } finally { $g.Dispose(); $sheet.Dispose(); $src.Dispose() }
  }
  $large = [Drawing.Bitmap]::new(($preview.Width*3),($preview.Height*3))
  $g = [Drawing.Graphics]::FromImage($large)
  try {
    $g.Clear([Drawing.ColorTranslator]::FromHtml('#101522'))
    $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
    $g.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::Half
    $g.DrawImage($preview,0,0,$large.Width,$large.Height)
    $large.Save((Join-Path $out 'preview.png'),[Drawing.Imaging.ImageFormat]::Png)
  } finally { $g.Dispose(); $large.Dispose() }
} finally { $preview.Dispose() }
