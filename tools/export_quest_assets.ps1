param([Parameter(Mandatory=$true)][string]$SourceRoot,[string]$AssetDirectory='assets/images/quests',[switch]$Trim)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$projectRoot=Split-Path -Parent $PSScriptRoot
$assetRoot=Join-Path $projectRoot $AssetDirectory
$manifest=Get-Content -LiteralPath (Join-Path $assetRoot 'manifest.json') -Raw | ConvertFrom-Json
$palette=@($manifest.palette | ForEach-Object { [System.Drawing.ColorTranslator]::FromHtml($_) })
$cellWidth=($manifest.assets | Measure-Object width -Maximum).Maximum*3
$cellHeight=($manifest.assets | Measure-Object height -Maximum).Maximum*3
$preview=[System.Drawing.Bitmap]::new($manifest.assets.Count*$cellWidth,$cellHeight,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
try {
  $index=0
  foreach($entry in $manifest.assets){
    $source=[System.Drawing.Bitmap]::new((Join-Path $SourceRoot $entry.generationFile))
    $sprite=[System.Drawing.Bitmap]::new($entry.width,$entry.height,[System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
      $left=0;$top=0;$right=$source.Width-1;$bottom=$source.Height-1
      if($Trim){
        $left=$source.Width;$top=$source.Height;$right=0;$bottom=0
        for($sy=0;$sy -lt $source.Height;$sy+=4){for($sx=0;$sx -lt $source.Width;$sx+=4){
          if($source.GetPixel($sx,$sy).A -ge 192){$left=[Math]::Min($left,$sx);$top=[Math]::Min($top,$sy);$right=[Math]::Max($right,$sx);$bottom=[Math]::Max($bottom,$sy)}
        }}
        $left=[Math]::Max(0,$left-4);$top=[Math]::Max(0,$top-4)
        $right=[Math]::Min($source.Width-1,$right+4);$bottom=[Math]::Min($source.Height-1,$bottom+4)
      }
      $cropWidth=$right-$left+1;$cropHeight=$bottom-$top+1
      $scale=[Math]::Min(($entry.width-4)/$cropWidth,($entry.height-4)/$cropHeight)
      $drawWidth=$cropWidth*$scale;$drawHeight=$cropHeight*$scale
      for($y=0;$y -lt $entry.height;$y++){for($x=0;$x -lt $entry.width;$x++){
        if($Trim){
          $px=($x+.5-($entry.width-$drawWidth)/2)/$scale;$py=($y+.5-($entry.height-$drawHeight)/2)/$scale
          if($px -lt 0 -or $px -ge $cropWidth -or $py -lt 0 -or $py -ge $cropHeight){continue}
          $color=$source.GetPixel($left+[int][Math]::Floor($px),$top+[int][Math]::Floor($py))
        }else{$color=$source.GetPixel([int][Math]::Floor(($x+.5)*$source.Width/$entry.width),[int][Math]::Floor(($y+.5)*$source.Height/$entry.height))}
        if($color.A -lt 128){continue}
        $best=$palette[0];$distance=[double]::PositiveInfinity
        foreach($candidate in $palette){
          $d=[Math]::Pow($color.R-$candidate.R,2)+[Math]::Pow($color.G-$candidate.G,2)+[Math]::Pow($color.B-$candidate.B,2)
          if($d -lt $distance){$distance=$d;$best=$candidate}
        }
        $sprite.SetPixel($x,$y,$best)
        for($dy=0;$dy -lt 3;$dy++){for($dx=0;$dx -lt 3;$dx++){$preview.SetPixel($index*$cellWidth+$x*3+$dx,$y*3+$dy,$best)}}
      }}
      $sprite.Save((Join-Path $projectRoot $entry.path),[System.Drawing.Imaging.ImageFormat]::Png)
    } finally {$source.Dispose();$sprite.Dispose()}
    $index++
  }
  $preview.Save((Join-Path $assetRoot 'preview.png'),[System.Drawing.Imaging.ImageFormat]::Png)
} finally {$preview.Dispose()}
Write-Output ('Exported '+$index+' pixel sprites with binary alpha and a shared 32-color palette.')
