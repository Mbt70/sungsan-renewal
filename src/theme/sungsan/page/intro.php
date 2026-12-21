<?php
include_once '../../../common.php';

$sungsan_page = 'intro';
$g5['title'] = '성산회 소개';
$ss_song_score_url = function_exists('sungsan_get_site_asset_url') ? sungsan_get_site_asset_url('song_score_url') : '';
$ss_org_chart_url = function_exists('sungsan_get_site_asset_url') ? sungsan_get_site_asset_url('org_chart_url') : '';
$ss_org_chart_is_archive = $ss_org_chart_url === '';

if (function_exists('sungsan_theme_asset_url')) {
    if ($ss_song_score_url === '') {
        $ss_song_score_url = sungsan_theme_asset_url(array(
            'img/sungsan-song-score.png',
            'img/sungsan-song-score.webp',
            'img/sungsan-song-score.jpg',
            'img/sungsan-song-score.jpeg',
        ));
    }
    if ($ss_org_chart_is_archive) {
        $ss_org_chart_url = sungsan_theme_asset_url(array(
            'img/sungsan-organization-2002.gif',
            'img/sungsan-organization-2002.png',
            'img/sungsan-organization-2002.jpg',
        ));
    }
}
include_once G5_THEME_PATH.'/head.php';
?>
<header id="message" class="ss-page-header" tabindex="-1">
    <div class="ss-container">
        <h1>성산회 소개</h1>
        <p>성산회는 1961년 12월 25일에 창립했습니다. 정당한 방법으로 경제 발전에 이바지하고 봉사로 사회복지에 기여한다는 뜻을 성산헌장에 담았습니다.</p>
    </div>
</header>

<div class="ss-section ss-intro-section">
    <div class="ss-container ss-intro-grid">
        <article id="charter" class="ss-panel ss-content ss-intro-card" aria-labelledby="ss-intro-charter" tabindex="-1">
            <h2 id="ss-intro-charter">성산헌장</h2>
            <figure class="ss-quote">
                <blockquote>
                    <p>본 회는 올바른 수단과 정당한 방법으로써 경제번영에 공헌할 수 있는 가치창조를 구현하며, 희생적인 정신과 봉사로써 사회 복지 향상에 기여함을 그 이념으로 한다.</p>
                    <p>이를 위하여 본 회의 회원이 되는 사람은 백절불굴의 용기와 노력과 끊임없는 창의력으로써 본 회의 이념을 달성토록 노력하며, 자신의 인격을 도야하고 겸양과 사랑의 일념으로써 협조정신을 발휘하여 본 회 발전을 이룩토록 해야 한다.</p>
                    <p>여기에 이러한 취지를 같이 하는 사람들의 노력을 결집할 필요가 있어 이에 ‘성산회’라는 기구를 설립한다.</p>
                </blockquote>
                <figcaption><time datetime="1961-12-25">1961년 12월 25일</time> · 초대 성산회장 김덕재</figcaption>
            </figure>
        </article>

        <article id="history" class="ss-panel ss-content ss-intro-card" aria-labelledby="ss-intro-history" tabindex="-1">
            <h2 id="ss-intro-history">연혁</h2>
            <ol class="ss-timeline">
                <li>
                    <time datetime="1961" class="ss-timeline-year">1961</time>
                    <strong>성산회 창립 및 성산헌장 제정</strong>
                </li>
                <li>
                    <time datetime="2002" class="ss-timeline-year">2002</time>
                    <strong>홈페이지에 성산회가와 조직도 수록</strong>
                </li>
                <li>
                    <time datetime="2026" class="ss-timeline-year">2026</time>
                    <strong>홈페이지 개편</strong>
                </li>
            </ol>
        </article>

        <article id="organization" class="ss-panel ss-content ss-intro-card" aria-labelledby="ss-intro-organization" tabindex="-1">
            <h2 id="ss-intro-organization">조직도</h2>
            <?php if ($ss_org_chart_url !== '') { ?>
                <figure class="ss-org-source">
                    <img src="<?php echo get_text($ss_org_chart_url); ?>" alt="<?php echo $ss_org_chart_is_archive ? '2002년 성산회 조직도' : '성산회 조직도'; ?>" loading="lazy">
                    <figcaption>
                        <?php if ($ss_org_chart_is_archive) { ?><span>2002년 자료</span><?php } ?>
                        <a href="<?php echo get_text($ss_org_chart_url); ?>">조직도 원본 보기</a>
                    </figcaption>
                </figure>
            <?php } else { ?>
                <p>등록된 조직도가 없습니다.</p>
            <?php } ?>
        </article>

        <article id="song" class="ss-panel ss-content ss-intro-card" aria-labelledby="ss-intro-song" tabindex="-1">
            <h2 id="ss-intro-song">성산회가</h2>
            <p>박목월 시 · 박재훈 곡</p>
            <?php if ($ss_song_score_url !== '') { ?>
                <figure class="ss-song-score">
                    <img src="<?php echo get_text($ss_song_score_url); ?>" alt="성산회가 악보" loading="lazy">
                    <figcaption><a href="<?php echo get_text($ss_song_score_url); ?>">악보 원본 보기</a></figcaption>
                </figure>
            <?php } ?>
            <div class="ss-song">
                <p class="ss-song-verse">
                    <span class="ss-song-num">1절</span>
                    기술과 인격을 갈고 닦아서<br>
                    사랑과 협조와 굳은 결의로<br>
                    사회의 번영과 복지를 위해<br>
                    뭉쳐서 아낌없이 이바지하자<br>
                    밤일수록 찬란히 빛나는 별빛 언제나 빛이 되자<br>
                    우리 성산회 언제나 빛이 되자 우리 성산회
                </p>
                <p class="ss-song-verse">
                    <span class="ss-song-num">2절</span>
                    기를수록 샘솟는 창의력으로<br>
                    불굴의 정신과 굳은 의지로<br>
                    자라는 내일의 사회를 위해<br>
                    젊음을 사루자 몸을 바치자<br>
                    제자리를 지켜서 빛나는 별빛 어디서나 빛이 되자<br>
                    우리 성산회 어디서나 빛이 되자 우리 성산회
                </p>
            </div>
        </article>
    </div>
</div>
<?php
include_once G5_THEME_PATH.'/tail.php';
