<?php
<?php
require_once(__DIR__ . '/../../config.php');
require_login();
$external = 'https://your-editor-host/app/index.html'; // TODO: set to your repo-hosted editor
redirect(new moodle_url($external));